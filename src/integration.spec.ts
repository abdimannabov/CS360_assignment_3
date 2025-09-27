import * as client from './client/client';
import Express from 'express';
import * as http from 'http';
import addTranscriptServerRoutes from './server/transcriptServer';
import { AddressInfo } from 'net';
import { setBaseURL } from './client/remoteService';
import * as db from './server/transcriptManager';
import { StudentID, Transcript } from './server/transcriptManager';
import { AxiosError } from 'axios';

/**
 * Tests for the Transcript Manager. This test suite automatically deploys a local testing server
 * and cleans it up when it's done. Each test is hermetic, as the datastore is cleared before each
 * test runs.
 */
describe('TranscriptManager Integration Tests', () => {
  let server: http.Server;

  beforeAll(async () => {
    const app = Express();
    server = http.createServer(app);
    addTranscriptServerRoutes(app);

    await server.listen();
    const address = server.address() as AddressInfo;
    setBaseURL(`http://localhost:${address.port}`);
  });

  afterAll(async () => {
    await server.close();
  });

  beforeEach(() => {
    db.initialize();
  });

  // --- Integration tests for client.addStudent ---
  describe('client.addStudent() - POST /transcripts', () => {
    it('should return a numeric ID and store the student (201 status)', async () => {
      const createdStudent = await client.addStudent('Aziza');
      expect(createdStudent.studentID).toBeGreaterThan(0);

      const azizaIDs = await client.getStudentIDs('Aziza');
      expect(azizaIDs).toContain(createdStudent.studentID);

      const azizaTranscript: Transcript = await client.getTranscript(createdStudent.studentID);
      expect(azizaTranscript).toBeDefined();
      expect(azizaTranscript.student.studentID).toBe(createdStudent.studentID);
      expect(azizaTranscript.grades).toEqual([]);
    });

    it('should return 400 for missing or empty student names', async () => {
      await expect(client.addStudent('')).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            data: expect.stringContaining('No student name specified')
          })
        })
      );
    });

    it('should allow multiple students to have the same name, giving them different IDs', async () => {
      const [createdAziza1, createdAziza2] = await Promise.all([
        client.addStudent('Aziza'),
        client.addStudent('Aziza'),
      ]);
      expect(createdAziza2.studentID).not.toBe(createdAziza1.studentID);

      const ids = await client.getStudentIDs('Aziza');

      expect(ids).toContain(createdAziza1.studentID);
      expect(ids).toContain(createdAziza2.studentID);
      expect(ids.length).toBe(2);
    });
  });

  // --- Integration tests for client.getTranscript ---
  describe('client.getTranscript() - GET /transcripts/:id', () => {
    let studentID: StudentID;
    beforeEach(async () => {
      studentID = (await client.addStudent('TestStudentForTranscript')).studentID;
    });

    it('should return 200 and the transcript for a valid ID', async () => {
      const transcript = await client.getTranscript(studentID);
      expect(transcript).toBeDefined();
      expect(transcript.student.studentID).toBe(studentID);
      expect(transcript.student.studentName).toBe('TestStudentForTranscript');
    });

    it('should return 404 for a missing student ID', async () => {
      const nonExistentID = 9999;
      await expect(client.getTranscript(nonExistentID)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 404,
            data: expect.stringContaining(`No student with id = ${nonExistentID}`)
          })
        })
      );
    });
  });

  // --- Integration tests for client.getStudentIDs ---
  describe('client.getStudentIDs() - GET /studentids?name=...', () => {
    it('should return all IDs for students with the given name', async () => {
      const idA1 = (await client.addStudent('Alpha')).studentID;
      const idB1 = (await client.addStudent('Beta')).studentID;
      const idA2 = (await client.addStudent('Alpha')).studentID;

      const alphaIDs = await client.getStudentIDs('Alpha');
      expect(alphaIDs).toContain(idA1);
      expect(alphaIDs).toContain(idA2);
      expect(alphaIDs.length).toBe(2);

      const betaIDs = await client.getStudentIDs('Beta');
      expect(betaIDs).toContain(idB1);
      expect(betaIDs.length).toBe(1);

      const missingNameIDs = await client.getStudentIDs('Gamma');
      expect(missingNameIDs).toEqual([]);
    });
  });

  // --- Integration tests for client.deleteStudent ---
  describe('client.deleteStudent() - DELETE /transcripts/:id', () => {
    let studentID: StudentID;
    beforeEach(async () => {
      studentID = (await client.addStudent('StudentToDelete')).studentID;
    });

    it('should return 204 and remove a deleted student', async () => {
      const initialIDs = await client.getStudentIDs('StudentToDelete');
      expect(initialIDs).toContain(studentID);

      const deleteResult = await client.deleteStudent(studentID);
      expect(deleteResult).toBe(""); // Expect empty string for 204 No Content

      const remainingIDs = await client.getStudentIDs('StudentToDelete');
      expect(remainingIDs).not.toContain(studentID);
      expect(remainingIDs.length).toBe(0);

      await expect(client.getTranscript(studentID)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 404,
            data: expect.stringContaining(`No student with id = ${studentID}`)
          })
        })
      );
    });

    it('should return 404 when attempting to delete a non-existent student', async () => {
      const nonExistentID = 9999;
      await expect(client.deleteStudent(nonExistentID)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 404,
            data: expect.stringContaining(`no student with ID = ${nonExistentID}`)
          })
        })
      );
    });
  });

  // --- Integration tests for client.addGrade ---
  describe('client.addGrade() - POST /transcripts/:studentID/:course', () => {
    let studentID: StudentID;
    beforeEach(async () => {
      studentID = (await client.addStudent('GradeStudent')).studentID;
    });

    it('should return 201 and add a grade for a valid student and new course', async () => {
      const result = await client.addGrade(studentID, 'CS360', 95);
      expect(result).toEqual({ grade: 95 });

      const transcript = await client.getTranscript(studentID);
      expect(transcript.grades).toContainEqual({ course: 'CS360', grade: 95 });
    });

    it('should return 400 for adding a duplicate grade for the same course', async () => {
      await client.addGrade(studentID, 'CS360', 95);
      await expect(client.addGrade(studentID, 'CS360', 90)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            data: expect.stringContaining(`student ${studentID} already has a grade in course CS360`)
          })
        })
      );
    });

    it('should return 400 for adding a grade with a non-numeric or invalid value', async () => {
      await expect(client.addGrade(studentID, 'CS400', NaN)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            data: expect.stringContaining('Invalid grade, must be a number')
          })
        })
      );
    });

    it('should return 400 for adding a grade to a non-existent student', async () => {
      const nonExistentID = 9999;
      await expect(client.addGrade(nonExistentID, 'CS101', 75)).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            data: expect.stringContaining(`no student with ID = ${nonExistentID}`)
          })
        })
      );
    });
  });

  // --- Integration tests for client.getGrade ---
  describe('client.getGrade() - GET /transcripts/:studentID/:course', () => {
    let studentID: StudentID;
    beforeEach(async () => {
      studentID = (await client.addStudent('GradeFetchStudent')).studentID;
      await client.addGrade(studentID, 'CS360', 95);
      await client.addGrade(studentID, 'CS411', 80);
    });

    it('should return the correct grade object for an existing student and course', async () => {
      const gradeResult = await client.getGrade(studentID, 'CS360');
      expect(gradeResult).toEqual({ studentID, course: 'CS360', grade: 95 });

      const gradeResult2 = await client.getGrade(studentID, 'CS411');
      expect(gradeResult2).toEqual({ studentID, course: 'CS411', grade: 80 });
    });

    it('should return 400 for a missing course for an existing student', async () => {
      await expect(client.getGrade(studentID, 'CS999')).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            data: expect.stringContaining(`no grade for student ${studentID} in course CS999`)
          })
        })
      );
    });

    it('should return 400 for a missing student', async () => {
      const nonExistentID = 9999;
      await expect(client.getGrade(nonExistentID, 'CS360')).rejects.toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            status: 400,
            // When studentID is missing, db.getTranscript returns undefined,
            // then `theTranscript.grades` throws a TypeError in transcriptManager.ts.
            // The server catches this and sends its message.
            data: expect.stringContaining('Cannot read properties of undefined (reading \'grades\')')
          })
        })
      );
    });
  });
});