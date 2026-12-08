export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

export const formatDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export const calculateAverageScore = (marks) => {
  if (!Array.isArray(marks) || marks.length === 0) {
    return null;
  }

  const validScores = marks
    .map((item) => Number(item?.score))
    .filter((score) => Number.isFinite(score));

  if (validScores.length === 0) {
    return null;
  }

  const total = validScores.reduce((sum, score) => sum + score, 0);
  return Number((total / validScores.length).toFixed(1));
};
