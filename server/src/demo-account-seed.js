function matchingUser(users, account) {
  return users.find((user) =>
    user.id === account.id || user.email?.toLowerCase() === account.email.toLowerCase()
  ) || null;
}

export async function seedMissingProductionDemoAccounts({
  enabled,
  appState,
  userModel,
  demoUsers,
  hashPassword,
  initialAdminEmail = ''
}) {
  if (!enabled) return { added: 0, skipped: 0 };

  let added = 0;
  let skipped = 0;
  for (const fixture of demoUsers) {
    if (matchingUser(appState.users, fixture)) {
      skipped += 1;
      continue;
    }
    if (fixture.role === 'admin' && String(initialAdminEmail).trim()) {
      skipped += 1;
      continue;
    }

    const { password } = fixture;
    if (typeof password !== 'string' || !password) {
      throw new Error('Production demo account fixture is missing a password.');
    }
    const isStudent = fixture.role === 'student';
    const isFaculty = fixture.role === 'faculty';
    const account = {
      id: fixture.id,
      name: fixture.name,
      email: fixture.email.toLowerCase(),
      role: fixture.role,
      department: fixture.department || (fixture.role === 'admin' ? 'Administration' : 'Computer Science'),
      studentId: isStudent ? fixture.studentId || fixture.rollNo || null : null,
      enrolledCourseIds: [],
      facultyEmployeeId: null,
      facultyStatus: isFaculty ? 'approved' : null,
      facultyApprovedAt: isFaculty ? new Date().toISOString() : null,
      facultyApprovedBy: isFaculty ? 'system-demo-seed' : null,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password, 10),
      isActive: true
    };

    try {
      const result = await userModel.updateOne(
        { email: account.email },
        { $setOnInsert: account },
        { upsert: true }
      );
      if (result.upsertedCount === 1) {
        appState.users.push(account);
        added += 1;
        continue;
      }
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }

    const stored = await userModel.findOne({
      $or: [{ email: account.email }, { id: account.id }]
    }).lean();
    if (stored && !matchingUser(appState.users, stored)) {
      const { _id, ...record } = stored;
      appState.users.push(record);
    }
    skipped += 1;
  }

  return { added, skipped };
}
