import { remoteDelete, remoteGet, remotePost } from './remoteService';
import { Course, StudentID, Transcript } from '../server/transcriptManager';


//method POST /transcripts adds new student to database, 
//requiring parameter name (but many students can have same name)

export async function addStudent(studentName: string): Promise<{ studentID: number }> {
  return remotePost('/transcripts', { name: studentName });
}


//method to retrieve transcript of student, if fails then no such student GET
export async function getTranscript(studentID: number): Promise<Transcript> {
  return remoteGet(`/transcripts/${studentID}`);
}


//returns list of IDs for student with given name
export async function getStudentIDs(studentName: string): Promise<StudentID[]> {
  return remoteGet(`studentids?name=${studentName}`);
}

//deletes student with given id, if not found then student doesnt exist
export async function deleteStudent(studentID: StudentID): Promise<void> {
  return remoteDelete(`/transcripts/${studentID}`);
}


//method to work with transcript, to add,change, remove grades
export async function addGrade(studentID: StudentID, course: Course, grade: number)
  : Promise<{ grade: number }> {
  return remotePost(`/transcripts/${studentID}/${course}`, { grade });
}

//retrieves student grade from required course
export async function getGrade(studentID: StudentID, course: Course)
  : Promise<Record<string, void>> {
  return remoteGet(`/transcripts/${studentID}/${course}`);
}

//returns list of all transcripts
export async function getAllTranscripts(): Promise<Transcript[]> {
  return remoteGet('/transcripts');
}
