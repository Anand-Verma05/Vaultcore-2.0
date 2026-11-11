// The ONLY shape a user may have when it leaves the server.
// password_hash, failed_logins and locked_until never appear here.
function toUserDTO(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.created_at,
  };
}

module.exports = { toUserDTO };
