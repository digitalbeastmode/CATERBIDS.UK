const router = require('express').Router();
const axios = require('axios');
const cheerio = require('cheerio');
const { authMiddleware } = require('../middleware/auth');

// ── Detect platform from URL ──────────────────────────
const detectPlatform = (url) => {
  if (url.includes('ebay.co.uk') || url.includes('ebay.com')) return 'ebay';
  if (url.includes('facebook.com/marketplace')) return 'facebook';
  return 'unknown';
};

// ── Scrape any URL with headers ───────────────────────
const fetchPage = async (url) => {
  const res = await axios.get(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-GB,en;q=0.9',
      'Cache-Control': 'no-cache'
    },
    timeout: 15000,
    maxRedirects: 5
  });
  return res.data;
};

// ── eBay Scraper ──────────────────────────────────────
const scrapeEbay = async (url) => {
  const html = await fetchPage(url);
  const $ = cheerio.load(html);

  const title = $('h1.x-item-title__mainTitle span').text().trim() ||
                $('[data-testid="x-item-title"]').text().trim() ||
                $('h1').first().text().trim();

  const priceRaw = $('.x-price-primary span.ux-textspans').first().text().trim() ||
                   $('[data-testid="x-price-primary"]').text().trim() ||
                   $('.notranslate').first().text().trim();
  const price = parseFloat(priceRaw.replace(/[^0-9.]/g, '')) || 0;

  const desc = $('#desc_ifr').attr('src') ? '' :
               $('.x-item-description-child').text().trim().substring(0, 2000) ||
               $('#viTabs_0_is').text().trim().substring(0, 2000) ||
               $('[data-testid="item-description"]').text().trim().substring(0, 2000);

  const condition = $('.x-item-condition-text .ux-textspans').first().text().trim() ||
                    $('[data-testid="x-item-condition"]').text().trim() || 'Good';

  const location = $('.ux-labels-values--itemLocation .ux-labels-values__values').text().trim() ||
                   $('[data-testid="x-item-location"]').text().trim() || 'UK';

  // Images
  const images = [];
  $('img[data-zoom-src]').each((i, el) => { if (i < 8) images.push($(el).attr('data-zoom-src')); });
  if (!images.length) $('img.img[src*="i.ebayimg"]').each((i, el) => { if (i < 8) images.push($(el).attr('src')?.replace('s-l300', 's-l1600')); });

  // Try to detect category from breadcrumbs
  const breadcrumb = $('.seo-breadcrumb-text').text().trim();

  return {
    platform: 'eBay',
    title: title.substring(0, 150),
    price,
    description: desc,
    condition: mapCondition(condition),
    location: location.replace(/,?\s*United Kingdom/i, '').trim(),
    images: images.filter(Boolean),
    original_url: url,
    breadcrumb
  };
};

// ── Facebook Marketplace Scraper ──────────────────────
const scrapeFacebook = async (url) => {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    // Facebook embeds data in JSON scripts
    let data = {};
    $('script[type="application/json"]').each((i, el) => {
      try {
        const json = JSON.parse($(el).html());
        const str = JSON.stringify(json);
        if (str.includes('marketplace_listing')) {
          data = json;
          return false;
        }
      } catch {}
    });

    // Try to extract from meta tags (more reliable)
    const title = $('meta[property="og:title"]').attr('content') ||
                  $('meta[name="title"]').attr('content') || 'Facebook Marketplace Item';

    const desc = $('meta[property="og:description"]').attr('content') ||
                 $('meta[name="description"]').attr('content') || '';

    const image = $('meta[property="og:image"]').attr('content') || '';

    const priceMatch = (title + ' ' + desc).match(/£[\d,]+(\.\d{2})?/);
    const price = priceMatch ? parseFloat(priceMatch[0].replace(/[£,]/g, '')) : 0;

    return {
      platform: 'Facebook Marketplace',
      title: title.replace(/\s*\|.*$/, '').trim().substring(0, 150),
      price,
      description: desc.substring(0, 2000),
      condition: 'Good',
      location: 'UK',
      images: image ? [image] : [],
      original_url: url,
      note: 'Facebook Marketplace has limited public data. Please review and complete the details below.'
    };
  } catch (err) {
    return {
      platform: 'Facebook Marketplace',
      title: '',
      price: 0,
      description: '',
      condition: 'Good',
      location: 'UK',
      images: [],
      original_url: url,
      note: 'Could not access this Facebook listing. Facebook requires login for most listings. Please paste the details manually below.',
      error: true
    };
  }
};

// ── Map condition text ────────────────────────────────
const mapCondition = (raw = '') => {
  const r = raw.toLowerCase();
  if (r.includes('new') || r.includes('brand new')) return 'New / Unused';
  if (r.includes('excellent') || r.includes('like new') || r.includes('refurbished')) return 'Excellent';
  if (r.includes('good') || r.includes('very good')) return 'Good';
  if (r.includes('fair') || r.includes('acceptable')) return 'Fair';
  if (r.includes('parts') || r.includes('repair') || r.includes('spares')) return 'Spares or Repairs';
  return 'Good';
};

// ── Map to CaterBids category ─────────────────────────
const guessCategory = (title = '', breadcrumb = '') => {
  const text = (title + ' ' + breadcrumb).toLowerCase();
  if (text.match(/oven|combi|range|cooker/)) return 'Ovens';
  if (text.match(/fryer|fry/)) return 'Fryers';
  if (text.match(/grill|griddle/)) return 'Grills';
  if (text.match(/fridge|refrigerat/)) return 'Fridges';
  if (text.match(/freez/)) return 'Freezers';
  if (text.match(/coffee|espresso|cappuccino|barista/)) return 'Coffee Machines';
  if (text.match(/dishwash|glasswash/)) return 'Dishwashers';
  if (text.match(/van|trailer|truck|mobile/)) return 'Food Vans';
  if (text.match(/pizza/)) return 'Pizza Equipment';
  if (text.match(/bread|bak|prover|dough/)) return 'Bakery Equipment';
  if (text.match(/bar|tap|pump|glass rack/)) return 'Bar Equipment';
  if (text.match(/stainless|prep table|sink/)) return 'Stainless Steel';
  if (text.match(/ice machine|ice maker/)) return 'Ice Machines';
  if (text.match(/lot|bundle|joblot|clearance/)) return 'Clearance / Job Lots';
  return 'Other';
};

// ── MAIN IMPORT ENDPOINT ──────────────────────────────
router.post('/', authMiddleware, async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'URL required' });

  const platform = detectPlatform(url);
  if (platform === 'unknown') {
    return res.status(400).json({
      error: 'Only eBay and Facebook Marketplace URLs are supported',
      supported: ['https://www.ebay.co.uk/itm/...', 'https://www.facebook.com/marketplace/item/...']
    });
  }

  try {
    let data;
    if (platform === 'ebay') data = await scrapeEbay(url);
    else data = await scrapeFacebook(url);

    // Auto-guess category
    data.suggested_category = guessCategory(data.title, data.breadcrumb || '');

    res.json({ success: true, data });
  } catch (err) {
    console.error('Import error:', err.message);
    res.status(500).json({
      error: 'Could not fetch listing. The item may have ended or the URL may be incorrect.',
      details: err.message
    });
  }
});

// ── IMPORT IMAGES (download and proxy) ───────────────
router.post('/fetch-image', authMiddleware, async (req, res) => {
  try {
    const { imageUrl } = req.body;
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 10000 });
    const contentType = response.headers['content-type'] || 'image/jpeg';
    res.set('Content-Type', contentType);
    res.send(Buffer.from(response.data));
  } catch (err) {
    res.status(400).json({ error: 'Could not fetch image' });
  }
});

module.exports = router;
