import { createWorkerHandler } from './handler';
import type { WorkerRequest, WorkerResponse } from './protocol';

const handler = createWorkerHandler((msg: WorkerResponse) => {
  self.postMessage(msg);
});

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  void handler.handleMessage(event.data);
};
