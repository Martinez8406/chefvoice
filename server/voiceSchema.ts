import { FunctionDeclaration, Type } from '@google/genai';
import { Language, TabConfig } from '../types';
import { getTabTitle } from '../translations';
import { getCustomTabs } from '../utils/voiceTools';

const BUILT_IN_FUNCTIONS: FunctionDeclaration[] = [
  {
    name: 'createAlert',
    parameters: {
      type: Type.OBJECT,
      description: 'Creates a to-do task or urgent message for the team.',
      properties: {
        message: { type: Type.STRING, description: 'Task content' },
        severity: { type: Type.STRING, enum: ['low', 'medium', 'high'], description: 'Importance' },
      },
      required: ['message'],
    },
  },
  {
    name: 'recordWaste',
    parameters: {
      type: Type.OBJECT,
      description: 'Records kitchen waste, food loss, or spoiled items.',
      properties: {
        item: { type: Type.STRING, description: 'Name of the wasted product' },
        quantity: { type: Type.STRING, description: 'Amount wasted (e.g., 2kg, 5 liters)' },
        reason: { type: Type.STRING, description: 'Reason for waste (burned, expired, spilled)' },
      },
      required: ['item'],
    },
  },
  {
    name: 'addToOrderList',
    parameters: {
      type: Type.OBJECT,
      description: 'Adds an item to the shortages/shopping list (built-in "Braki" tab only).',
      properties: {
        item: { type: Type.STRING, description: 'Item name to order' },
        quantity: { type: Type.STRING, description: 'Quantity needed' },
      },
      required: ['item'],
    },
  },
  {
    name: 'addToProductionPlan',
    parameters: {
      type: Type.OBJECT,
      description: 'Records items consumed or used during the cooking process.',
      properties: {
        task: { type: Type.STRING, description: 'Description of what was consumed or used up' },
      },
      required: ['task'],
    },
  },
  {
    name: 'addToTomorrowPlan',
    parameters: {
      type: Type.OBJECT,
      description: 'Adds a task or note specifically intended for tomorrow or the next shift.',
      properties: {
        task: { type: Type.STRING, description: 'Task or note content for tomorrow' },
      },
      required: ['task'],
    },
  },
];

const buildCustomTabFunction = (customTabs: TabConfig[], lang: Language): FunctionDeclaration | null => {
  if (customTabs.length === 0) return null;

  const tabNames = customTabs.map((tab) => getTabTitle(tab, lang));

  return {
    name: 'addToCustomTab',
    parameters: {
      type: Type.OBJECT,
      description: 'Saves a note to a user-defined custom tab when the chef explicitly names that tab.',
      properties: {
        tabName: {
          type: Type.STRING,
          enum: tabNames,
          description: 'Exact name of the custom tab mentioned by the chef',
        },
        content: { type: Type.STRING, description: 'Note content to save' },
        quantity: { type: Type.STRING, description: 'Optional quantity' },
      },
      required: ['tabName', 'content'],
    },
  };
};

export const buildVoiceFunctions = (tabs: TabConfig[], lang: Language): FunctionDeclaration[] => {
  const customFn = buildCustomTabFunction(getCustomTabs(tabs), lang);
  return customFn ? [...BUILT_IN_FUNCTIONS, customFn] : [...BUILT_IN_FUNCTIONS];
};
