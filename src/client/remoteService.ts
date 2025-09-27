import axios, { AxiosResponse, AxiosError } from 'axios';

// all references to axios are localized here

const inputPort = process.env.PORT || 4001;
let axiosClient = axios.create({ baseURL: `http://localhost:${inputPort}` });

export function setBaseURL(baseURL: string) {
  axiosClient = axios.create({ baseURL: baseURL });
}

export async function remoteGet<T>(path: string): Promise<T> {
  try {
    const response: AxiosResponse<T> = await axiosClient.get(path);
    return response.data;
  } catch (e) {
    //if it's an AxiosError, rethrow it directly to preserve response details
    if (axios.isAxiosError(e)) {
      throw e;
    }
    //otherwise throw a generic Error
    throw new Error('An unexpected error occurred during GET request: ' + (e as Error).message);
  }
}

export async function remoteDelete<T>(path: string): Promise<T> {
  try {
    const response: AxiosResponse<T> = await axiosClient.delete(path);
    return response.data;
  } catch (e) {
    if (axios.isAxiosError(e)) {
      throw e;
    }
    throw new Error('An unexpected error occurred during DELETE request: ' + (e as Error).message);
  }
}

export async function remotePost<T>(path: string, data?: object): Promise<T> {
  try {
    const response: AxiosResponse<T> = await axiosClient.post(path, data);
    return response.data;
  } catch (e) {
    if (axios.isAxiosError(e)) {
      throw e;
    }
    throw new Error('An unexpected error occurred during POST request: ' + (e as Error).message);
  }
}