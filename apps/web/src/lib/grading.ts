export function gradeKenyanScore(score: number) {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  const cbcRubric = s >= 80 ? "EE" : s >= 65 ? "ME" : s >= 50 ? "AE" : "BE";

  const scale: [number, string, number][] = [
    [80, "A", 12], [75, "A-", 11], [70, "B+", 10], [65, "B", 9],
    [60, "B-", 8], [55, "C+", 7], [50, "C", 6], [45, "C-", 5],
    [40, "D+", 4], [35, "D", 3], [30, "D-", 2], [0, "E", 1],
  ];
  const [, kcseGrade, kcsePoints] = scale.find(([min]) => s >= min) || [0, "E", 1];

  const remark =
    s >= 80 ? "Exceeding Expectations. Keep up the exemplary work!" :
    s >= 65 ? "Meeting Expectations. Consistent effort shown." :
    s >= 50 ? "Approaching Expectations. More practice needed." :
    "Below Expectations. Requires targeted remedial support.";

  return { score: s, cbcRubric, kcseGrade, kcsePoints, remark };
}
