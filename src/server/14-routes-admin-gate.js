  // ----- admin only from here -----
  if (user.role !== 'admin') return err('not allowed', 403);

