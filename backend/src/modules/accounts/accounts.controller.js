// HTTP only. The owner always comes from req.user (the verified token),
// never from the body or the URL.
const accountsService = require('./accounts.services');

async function open(req, res) {
  const account = await accountsService.openAccount(req.user.id);
  res.status(201).json({ account });
}

async function list(req, res) {
  const accounts = await accountsService.listMyAccounts(req.user.id);
  res.status(200).json({ accounts });
}

async function getOne(req, res) {
  const account = await accountsService.getMyAccount(req.user.id, req.valid.params.id);
  res.status(200).json({ account });
}

module.exports = { open, list, getOne };
