// Отдельный поток для модели, чтобы интерфейс не подвисал.
import { WebWorkerMLCEngineHandler } from '../vendor/web-llm.js';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
