import serverless from 'serverless-http';
import { createApiApp } from '../../server/api';

const app = createApiApp();

export const handler = serverless(app);
