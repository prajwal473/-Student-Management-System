const Student = require('../models/Student');
const { EDITABLE_FIELDS } = require('../middleware/validateStudent');

/**
 * Picks only allowed editable fields from the incoming request body.
 */
const extractStudentPayload = (body) => {
  const payload = {};

  for (const field of EDITABLE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      payload[field] = body[field];
    }
  }

  return payload;
};

/**
 * GET /api/students
 * Retrieve paginated, sorted, and filtered student records.
 */
const getAllStudents = async (req, res) => {
  const { filter, sort, page, limit, skip } = req.studentQuery;

  const [totalRecords, students] = await Promise.all([
    Student.countDocuments(filter),
    Student.find(filter).sort(sort).skip(skip).limit(limit),
  ]);

  const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / limit);

  return res.status(200).json({
    status: 'success',
    data: students,
    pagination: {
      totalRecords,
      currentPage: page,
      pageSize: limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: totalPages > 0 && page > 1,
    },
  });
};

/**
 * POST /api/students
 * Create a new student record.
 */
const createStudent = async (req, res) => {
  const payload = extractStudentPayload(req.body);
  const student = await Student.create(payload);
  return res.status(201).json(student);
};

/**
 * GET /api/students/:id
 * Retrieve a single student by MongoDB ObjectId.
 */
const getStudentById = async (req, res) => {
  const student = await Student.findById(req.params.id);

  if (!student) {
    return res.status(404).json({
      status: 'error',
      message: 'Student not found',
    });
  }

  return res.status(200).json(student);
};

/**
 * PUT /api/students/:id
 * Fully update a student's editable fields, resetting omitted optional fields to schema defaults.
 */
const updateStudent = async (req, res) => {
  const student = await Student.findById(req.params.id);

  if (!student) {
    return res.status(404).json({
      status: 'error',
      message: 'Student not found',
    });
  }

  const { name, rollNumber, email, marks, isActive, enrolledAt } = req.body;

  student.name = name;
  student.rollNumber = rollNumber;
  student.email = email;
  student.marks = marks !== undefined ? marks : [];
  student.isActive = isActive !== undefined ? isActive : true;
  if (enrolledAt !== undefined) {
    student.enrolledAt = enrolledAt;
  }

  const updatedStudent = await student.save();
  return res.status(200).json(updatedStudent);
};

/**
 * PATCH /api/students/:id
 * Partially update a student's editable fields while preserving unprovided fields.
 */
const patchStudent = async (req, res) => {
  const student = await Student.findById(req.params.id);

  if (!student) {
    return res.status(404).json({
      status: 'error',
      message: 'Student not found',
    });
  }

  const updates = extractStudentPayload(req.body);
  Object.assign(student, updates);

  const updatedStudent = await student.save();
  return res.status(200).json(updatedStudent);
};

/**
 * DELETE /api/students/:id
 * Delete a student by MongoDB ObjectId.
 */
const deleteStudent = async (req, res) => {
  const deletedStudent = await Student.findByIdAndDelete(req.params.id);

  if (!deletedStudent) {
    return res.status(404).json({
      status: 'error',
      message: 'Student not found',
    });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Student deleted successfully',
    data: deletedStudent,
  });
};

module.exports = {
  getAllStudents,
  createStudent,
  getStudentById,
  updateStudent,
  patchStudent,
  deleteStudent,
};
