const router = require('express').Router();
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const axios = require('axios');

const callClaude = async (prompt) => {
  if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY.includes('PASTE')) {
    return 'AI features require an Anthropic API key. Add ANTHROPIC_API_KEY to your .env file.';
  }
  const res = await axios.post('https://api.anthropic.com/v1/messages', {
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }]
  }, {
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }
  });
  return res.data.content?.[0]?.text || 'No response';
};

// AI Listing Writer
router.post('/listing-writer', authMiddleware, async (req, res) => {
  try {
    const { description } = req.body;
    const result = await callClaude(`You are an expert listing writer for CaterBids.uk, a UK marketplace for commercial catering equipment.
The seller described their item as: "${description}"
Write:
1. TITLE: SEO-friendly listing title (max 80 chars)
2. DESCRIPTION: Professional 3-paragraph description
3. CATEGORY: Best matching category from: Ovens, Fryers, Grills, Fridges, Freezers, Coffee Machines, Dishwashers, Food Vans, Bar Equipment, Pizza Equipment, Bakery Equipment, Clearance / Job Lots
4. CONDITION: One line summary
5. KEYWORDS: 6 search keywords
Format with numbered sections.`);
    res.json({ result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// AI Price Suggestion
router.post('/price-suggestion', authMiddleware, async (req, res) => {
  try {
    const { title, category, condition, brand, year } = req.body;
    const result = await callClaude(`You are a UK commercial catering equipment pricing expert for CaterBids.uk.
Item: ${title || 'Commercial Equipment'}, Category: ${category}, Brand: ${brand}, Condition: ${condition}, Year: ${year || 'Unknown'}
Provide:
1. PRICE RANGE: e.g. £X – £Y
2. RECOMMENDED ASKING PRICE: with reason
3. PRICING FACTORS: 3 bullet points
4. TIP: One actionable selling tip
Be specific for UK second-hand market.`);
    res.json({ result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Admin AI tools
router.post('/admin/:tool', adminMiddleware, async (req, res) => {
  try {
    const { input } = req.body;
    const prompts = {
      blog: `Write a 600-word SEO blog post for CaterBids.uk on: "${input}". Include title, intro, 4 sections, tips, and CTA.`,
      social: `Write 3 social posts for CaterBids.uk on "${input}": 1) Facebook (100 words) 2) Instagram (60 words + hashtags) 3) Twitter (280 chars)`,
      seo: `Write SEO landing page copy for CaterBids.uk targeting: "${input}". Include H1, meta description, intro, 3 benefits, FAQ, CTA.`,
      email: `Write email campaign for CaterBids.uk on: "${input}". Include subject, preview text, body, and CTA.`,
      fraud: `Analyse this listing/message for fraud indicators: "${input}". Provide: RISK LEVEL, FLAGS, RECOMMENDATION, REASON.`,
      price: `Give UK market price analysis for commercial catering: "${input}". Include price range, average, demand level.`
    };
    if (!prompts[req.params.tool]) return res.status(400).json({ error: 'Unknown tool' });
    const result = await callClaude(prompts[req.params.tool]);
    res.json({ result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
