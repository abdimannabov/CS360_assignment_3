import * as db from './transcriptManager';
import { StudentID, Transcript } from './transcriptManager';

describe('Unit Tests for transcriptManager.ts', () => {
  //ensure each test starts with a clean slate for hermeticity
  beforeEach(() => {
    db.initialize();
  });

  //initial check after initialization
  it('should create 4 dummy students when you call initialize()', () => {
    const transcripts = db.getAll();
    expect(transcripts.length).toBe(4);
  });

  //method to return a numeric ID and stores the student
  describe('addStudent() method', () => {
    it('should return a numeric ID and store the student for valid input', () => {
      const initialStudentCount = db.getAll().length;
      const newStudentID = db.addStudent('Alice');

      //returned ID must be a number > 0
      expect(typeof newStudentID).toBe('number');
      expect(newStudentID).toBeGreaterThan(0);
      //more specific check for ID increment based on current implementation
      expect(newStudentID).toBe(initialStudentCount + 1);

      //getStudentIDs() includes the newly added student's ID
      const aliceIDs = db.getStudentIDs('Alice');
      expect(aliceIDs).toContain(newStudentID);

      //getTranscript() has empty grades by default
      const aliceTranscript = db.getTranscript(newStudentID);
      expect(aliceTranscript).toBeDefined();
      expect(aliceTranscript.grades).toEqual([]);
      expect(aliceTranscript.student.studentName).toBe('Alice');
    });

    it('should throw an error for null or empty student names', () => {
      //test for null name
      expect(() => db.addStudent(null)).toThrow("Name can't be null");
      //test for empty string name
      expect(() => db.addStudent('')).toThrow("Name can't be empty");
    });
  });

  //different students get different IDs, even with same name
  describe('Different students get different IDs', () => {
    it('should assign different IDs to students with the same name', () => {
      const initialIDCount = db.getAll().length; //Last ID used by initialize()
      const studentName = 'SameNameStudent';

      const id1 = db.addStudent(studentName);
      const id2 = db.addStudent(studentName);

      //assert IDs differ
      expect(id1).not.toBe(id2);
      expect(id1).toBe(initialIDCount + 1);
      expect(id2).toBe(initialIDCount + 2);

      //assert getStudentIDs(name) includes both
      const idsForSameName = db.getStudentIDs(studentName);
      expect(idsForSameName).toContain(id1);
      expect(idsForSameName).toContain(id2);
      expect(idsForSameName.length).toBe(2);
    });
  });

  //getTranscript() returns undefined for missing ID
  describe('getTranscript() method', () => {
    it('should return undefined for a non-existent student ID', () => {
      const nonExistentID = 9999; //high ID unlikely to exist
      const transcript = db.getTranscript(nonExistentID);
      expect(transcript).toBeUndefined();
    });

    it('should return the correct transcript for an existing student ID', () => {
      const studentID = db.addStudent('TestStudent');
      const transcript = db.getTranscript(studentID);
      expect(transcript).toBeDefined();
      expect(transcript.student.studentID).toBe(studentID);
      expect(transcript.student.studentName).toBe('TestStudent');
    });
  });

  //deleteStudent() removes only the requested student and throws for missing ---
  describe('deleteStudent() method', () => {
    it('should delete the specified student and leave others untouched', () => {
      const id1 = db.addStudent('Student One');
      const id2 = db.addStudent('Student Two');
      const id3 = db.addStudent('Student Three');

      db.deleteStudent(id2); //delete the middle student

      //check if id2 is no longer present
      expect(db.getTranscript(id2)).toBeUndefined();
      expect(db.getStudentIDs('Student Two').length).toBe(0);

      //check if id1 and id3 are still present
      expect(db.getTranscript(id1)).toBeDefined();
      expect(db.getStudentIDs('Student One')).toContain(id1);
      expect(db.getTranscript(id3)).toBeDefined();
      expect(db.getStudentIDs('Student Three')).toContain(id3);

      //verify the total count
      expect(db.getAll().length).toBe(4 + 3 - 1); // 4 initial + 3 added - 1 deleted
    });

    it('should throw an error when attempting to delete a non-existent student', () => {
      const nonExistentID = 9999;
      expect(() => db.deleteStudent(nonExistentID)).toThrow(`no student with ID = ${nonExistentID}`);

      //also verify that deleting an already deleted student throws
      const studentToDelete = db.addStudent('Temp Student');
      db.deleteStudent(studentToDelete);
      expect(() => db.deleteStudent(studentToDelete)).toThrow(`no student with ID = ${studentToDelete}`);
    });
  });

  //addGrade() happy path and duplicate course rejection
  describe('addGrade() method', () => {
    let studentID: StudentID;

    beforeEach(() => {
      studentID = db.addStudent('GradeTestStudent');
    });

    it('should successfully add multiple grades for different courses', () => {
      db.addGrade(studentID, 'CS360', 95);
      db.addGrade(studentID, 'CS411', 85);

      const transcript = db.getTranscript(studentID);
      expect(transcript.grades).toEqual([
        { course: 'CS360', grade: 95 },
        { course: 'CS411', grade: 85 },
      ]);
    });

    it('should throw an error when attempting to add a grade for an existing course', () => {
      db.addGrade(studentID, 'CS360', 95);
      expect(() => db.addGrade(studentID, 'CS360', 90)).toThrow(
        `student ${studentID} already has a grade in course CS360`,
      );
    });

    it('should throw an error when attempting to add a grade for a non-existent student', () => {
      const nonExistentID = 9999;
      expect(() => db.addGrade(nonExistentID, 'CS101', 70)).toThrow(
        `no student with ID = ${nonExistentID}`,
      );
    });
  });

  //getGrade() returns correct numeric grade and errors for missing student/course
  describe('getGrade() method', () => {
    let studentID: StudentID;

    beforeEach(() => {
      studentID = db.addStudent('GetGradeTestStudent');
      db.addGrade(studentID, 'CS360', 95);
      db.addGrade(studentID, 'CS411', 80);
    });

    it('should return the correct numeric grade for an existing course', () => {
      expect(db.getGrade(studentID, 'CS360')).toBe(95);
      expect(db.getGrade(studentID, 'CS411')).toBe(80);
    });

    it('should throw an error for a missing course for an existing student', () => {
      expect(() => db.getGrade(studentID, 'CS999')).toThrow(
        `no grade for student ${studentID} in course CS999`,
      );
    });

    it('should throw an error for a missing student', () => {
      const nonExistentID = 9999;
      expect(() => db.getGrade(nonExistentID, 'CS360')).toThrow();
    });
  });
});