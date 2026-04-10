import { AgentController } from './src/core/AgentController';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

async function testAgent() {
  console.log('Testing AgentController message processing...');
  const controller = new AgentController();
  try {
    const response = await controller.processMessage('test_user', 'test_chat', 'Olá, como você está?');
    console.log('Agent Response:', response);
    console.log('✅ TEST SUCCESSFUL');
  } catch (error: any) {
    console.error('❌ TEST FAILED');
    console.error(error);
  }
}

testAgent();
