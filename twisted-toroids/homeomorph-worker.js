import { createScheduler } from './homeomorph-engine.js';

const receive = createScheduler((message, transfer) => self.postMessage(message, transfer));
self.onmessage = (event) => receive(event.data);
