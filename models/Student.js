const mongoose = require('mongoose');

/**
 * Sub-schema for individual subject marks inside a Student document.
 */
const markSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score must be a non-negative number'],
    },
  },
  { _id: false }
);

/**
 * Mongoose schema for the Student collection.
 */
const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    rollNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    marks: {
      type: [markSchema],
      default: [],
    },
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    // Adds createdAt and updatedAt without replacing the custom enrolledAt field
    timestamps: true,
  }
);

// Reuse existing compiled model if present to prevent OverwriteModelError
const Student = mongoose.models.Student || mongoose.model('Student', studentSchema);

module.exports = Student;
