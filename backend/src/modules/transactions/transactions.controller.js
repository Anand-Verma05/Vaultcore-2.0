const transferService = require('./transactions.services');

// 201 = new transfer completed
// 200 = replay of a completed transfer (same Idempotency-Key, same request)
// 422 = transfer FAILED a business rule (new or replayed; the reason is in the body)
async function createTransfer(req, res) {
  const { transaction, replayed } = await transferService.transfer({
    userId: req.user.id,
    idempotencyKey: req.valid.headers['idempotency-key'],
    ...req.valid.body,
  });

  let status = 201;
  if (transaction.status === 'FAILED') status = 422;
  else if (replayed) status = 200;

  res.status(status).json({ transaction, replayed });
}

module.exports = { createTransfer };
