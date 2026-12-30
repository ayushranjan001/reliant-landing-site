// Explainable matching engine — scores approved teachers against a requirement
// without ever auto-confirming a match. Admin review is always required.

function norm(value) {
  return String(value || '').trim().toLowerCase();
}

function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(norm).filter(Boolean);
}

export function scoreTeacherMatch(requirement, teacher) {
  let score = 0;
  const reasons = [];

  // 1. Subject compatibility (up to 35 points)
  const reqSubjects = normList(requirement?.subjects);
  const teacherSubjects = normList(teacher?.subjects);
  if (reqSubjects.length > 0 && teacherSubjects.length > 0) {
    const matched = reqSubjects.filter((s) =>
      teacherSubjects.some((ts) => ts.includes(s) || s.includes(ts)),
    );
    if (matched.length > 0) {
      const pts = Math.round((matched.length / reqSubjects.length) * 35);
      score += pts;
      reasons.push(`Subject match (${matched.length}/${reqSubjects.length})`);
    }
  }

  // 2. Class / grade compatibility (up to 20 points)
  const reqGrade = norm(requirement?.grade);
  const teacherGrades = normList(teacher?.grades);
  if (reqGrade && teacherGrades.some((g) => g.includes(reqGrade) || reqGrade.includes(g))) {
    score += 20;
    reasons.push('Grade match');
  }

  // 3. Teaching mode compatibility (up to 15 points)
  const reqMode = norm(requirement?.tuition_mode);
  const tMode = norm(teacher?.teaching_mode);
  if (reqMode && tMode) {
    if (tMode === 'both' || reqMode === 'both' || tMode === reqMode) {
      score += 15;
      reasons.push(`Mode match (${tMode})`);
    }
  }

  // 4. Location / locality compatibility (up to 15 points)
  const reqCity = norm(requirement?.city);
  const reqLocality = norm(requirement?.locality);
  const tCity = norm(teacher?.city);
  const tLocalities = normList(teacher?.localities);
  if (reqMode === 'online' || tMode === 'online') {
    score += 10;
    reasons.push('Online compatible');
  } else if (reqCity && tCity && reqCity === tCity) {
    score += 8;
    if (reqLocality && tLocalities.some((loc) => loc.includes(reqLocality) || reqLocality.includes(loc))) {
      score += 7;
      reasons.push('Locality match');
    } else {
      reasons.push('Same city');
    }
  }

  // 5. Budget compatibility (up to 10 points)
  const bMax = Number(requirement?.budget_max || 0);
  const bMin = Number(requirement?.budget_min || 0);
  const tMin = Number(teacher?.expected_fee_min || 0);
  const tMax = Number(teacher?.expected_fee_max || 0);
  if ((bMax > 0 || bMin > 0) && (tMin > 0 || tMax > 0)) {
    const lowB = bMin || 0;
    const highB = bMax || Number.MAX_SAFE_INTEGER;
    const lowT = tMin || 0;
    const highT = tMax || Number.MAX_SAFE_INTEGER;
    if (lowT <= highB && highT >= lowB) {
      score += 10;
      reasons.push('Budget overlap');
    }
  }

  // 6. Qualification & experience bonus (up to 5 points)
  const exp = Number(teacher?.experience_years || 0);
  const quals = normList(teacher?.qualifications);
  if (exp >= 2 || quals.length > 0) {
    score += Math.min(5, (quals.length > 0 ? 2 : 0) + (exp >= 3 ? 3 : exp >= 1 ? 2 : 0));
    if (exp > 0) reasons.push(`${exp} yr exp`);
  }

  return {
    teacher,
    score: Math.min(100, score),
    reasons,
  };
}

export function rankTeachersForRequirement(requirement, teachers = []) {
  return teachers
    .filter((t) => t.verification_status === 'approved')
    .map((teacher) => scoreTeacherMatch(requirement, teacher))
    .sort((a, b) => b.score - a.score);
}
