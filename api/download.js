'use strict';
const release = require('../release.js');
const manifest = require('../version.json');

module.exports = function download(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET','HEAD'].includes(req.method)) return res.status(405).end();
  const target = req.query.platform;
  if (!release.targets.includes(target)) return res.status(404).end();
  if (!release.approved(manifest)) return res.status(503).end('No approved ApexGP release is available.');
  res.setHeader('Location', release.url(manifest,target));
  res.status(302).end();
};
