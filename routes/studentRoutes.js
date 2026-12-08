const express = require('express');
const authenticateToken = require('../middleware/authenticateToken');
const {
  getAllStudents,
  createStudent,
  getStudentById,
  updateStudent,
  patchStudent,
  deleteStudent,
} = require('../controllers/studentController');
const {
  validateObjectId,
  validateStudentQuery,
  createStudentRules,
  putStudentRules,
  patchStudentRules,
  handleValidationErrors,
} = require('../middleware/validateStudent');

const router = express.Router();

// Protect all student endpoints with JWT authentication
router.use(authenticateToken);

router
  .route('/')
  .get(validateStudentQuery, getAllStudents)
  .post(createStudentRules, handleValidationErrors, createStudent);

router
  .route('/:id')
  .get(validateObjectId, getStudentById)
  .put(validateObjectId, putStudentRules, handleValidationErrors, updateStudent)
  .patch(validateObjectId, patchStudentRules, handleValidationErrors, patchStudent)
  .delete(validateObjectId, deleteStudent);

module.exports = router;
