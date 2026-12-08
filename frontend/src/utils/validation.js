const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const isValidEmail = (value) =>
  typeof value === 'string' && EMAIL_REGEX.test(value.trim());

export const validateLoginForm = ({ email, password }) => {
  const errors = {};

  if (!email || !email.trim()) {
    errors.email = 'Email is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
};

export const validateRegisterForm = ({ name, email, password }) => {
  const errors = {};

  if (!name || !name.trim()) {
    errors.name = 'Name is required.';
  }

  if (!email || !email.trim()) {
    errors.email = 'Email is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  return errors;
};

/**
 * Validates student form inputs matching backend POST (create) and PUT/PATCH (edit) rules.
 */
export const validateStudentForm = (values, { requireFullRecord = false } = {}) => {
  const errors = {};

  if (!values.name || !values.name.trim()) {
    errors.name = 'Student name is required.';
  }

  if (requireFullRecord && (!values.rollNumber || !values.rollNumber.trim())) {
    errors.rollNumber = 'Roll number is required for a full update.';
  }

  if (requireFullRecord && (!values.email || !values.email.trim())) {
    errors.email = 'Email is required for a full update.';
  } else if (values.email && values.email.trim() && !isValidEmail(values.email)) {
    errors.email = 'Please provide a valid email address.';
  }

  if (Array.isArray(values.marks)) {
    const markErrors = [];
    values.marks.forEach((mark, index) => {
      const itemError = {};
      if (!mark.subject || !String(mark.subject).trim()) {
        itemError.subject = 'Subject is required.';
      }
      const numericScore = Number(mark.score);
      if (mark.score === '' || mark.score === null || mark.score === undefined || Number.isNaN(numericScore)) {
        itemError.score = 'Valid numeric score is required.';
      } else if (numericScore < 0) {
        itemError.score = 'Score cannot be negative.';
      }
      if (Object.keys(itemError).length > 0) {
        markErrors[index] = itemError;
      }
    });

    if (markErrors.some(Boolean)) {
      errors.marks = markErrors;
    }
  }

  return errors;
};
