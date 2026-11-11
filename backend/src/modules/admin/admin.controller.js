const adminService = require('./admin.service');

async function searchAccounts(req, res) {
  const { limit, offset } = req.valid.query;
  const accounts = await adminService.searchAccounts(req.valid.query);
  res.status(200).json({ accounts, limit, offset });
}

async function changeAccountStatus(req, res) {
  const account = await adminService.changeAccountStatus(req.user.id, req.valid.params.id, req.valid.body);
  res.status(200).json({ account });
}

module.exports = { searchAccounts, changeAccountStatus };
