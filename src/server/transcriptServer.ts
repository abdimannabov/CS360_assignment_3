import CORS from 'cors';
import express from 'express';
import { Express, Request, Response } from 'express';
import * as db from './transcriptManager';

export default function addTranscriptServerRoutes(app: Express) {
  // allow requests from any port or source.
  app.use(CORS());

  // for parsing application/json
  app.use(express.json());

  // GET /transcripts
  app.get('/transcripts', (req: Request, res: Response) => {
    const data = db.getAll();
    // console.log(data); // Can comment out for less test output noise
    res.status(200).send(data);
  });

  // POST /transcripts
  app.post('/transcripts', (req: Request, res: Response) => {
    const studentName: string = req.body.name;
    if (!studentName) {
      res.status(400).send('No student name specified');
      return;
    }
    try {
      const studentID = db.addStudent(studentName);
      res.status(201).send({ studentID });
    } catch (e) {
      console.trace(e);
      res.status(400).send((e as Error).message);
    }
  });

  // GET  /transcripts/:id
  app.get('/transcripts/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const theTranscript = db.getTranscript(parseInt(id));
    if (theTranscript === undefined) {
      res.status(404).send(`No student with id = ${id}`);
    } else {
      res.status(200).send(theTranscript);
    }
  });

  // GET  /studentids?name=string
  app.get('/studentids', (req: Request, res: Response) => {
    const studentName = req.query.name as string;
    const ids = db.getStudentIDs(studentName);
    res.status(200).send(ids);
  });

  // DELETE /transcripts/:ID
  app.delete('/transcripts/:id', (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    try {
      db.deleteStudent(id);
      res.sendStatus(204); // Sends 204 No Content, which `axios` often parses as an empty string `""` data
    } catch (e) {
      res.status(404).send((e as Error).message); // Send only the error message for 404
    }
  });

  // POST /transcripts/:studentID/:course
  app.post('/transcripts/:studentID/:course', (req: Request, res: Response) => {
    try {
      const studentID = parseInt(req.params.studentID);
      const course = req.params.course as string;
      const grade = parseInt(req.body.grade as string);
      if (isNaN(grade)) { // Robust check for non-numeric grade
        res.status(400).send(`Invalid grade, must be a number. Got ${req.body.grade}`);
        return;
      }
      db.addGrade(studentID, course, grade);
      // Client's `addGrade` expects `Promise<{ grade: number }>`.
      // So, send back the added grade in the response body.
      res.status(201).send({ grade });
    } catch (e) {
      console.trace(e);
      res.status(400).send((e as Error).message); // Send only the error message
    }
  });

  // GET /transcripts/:studentID/:course
  app.get('/transcripts/:studentID/:course', (req: Request, res: Response) => {
    try {
      const studentID = parseInt(req.params.studentID);
      const { course } = req.params;
      const grade = db.getGrade(studentID, course);
      res.status(200).send({ studentID, course, grade });
    } catch (e) {
      res.status(400).send((e as Error).message); // Send only the error message
    }
  });
}