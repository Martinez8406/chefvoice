import { FunctionDeclaration, Type } from '@google/genai';
import { Language, NewKitchenNote, NoteType, TabConfig } from '../types';
import { getTabTitleVariants, isCustomTabId } from './localization';
import { getTabTitle, translations } from '../translations';

const BUILT_IN_FUNCTIONS: FunctionDeclaration[] = [
  {
    name: 'createAlert',
    parameters: {
      type: Type.OBJECT,
      description: 'Creates a to-do task or urgent message for the team.',
      properties: {
        message: { type: Type.STRING, description: 'Task content' },
        severity: { type: Type.STRING, enum: ['low', 'medium', 'high'], description: 'Importance' }
      },
      required: ['message']
    }
  },
  {
    name: 'recordWaste',
    parameters: {
      type: Type.OBJECT,
      description: 'Records kitchen waste, food loss, or spoiled items.',
      properties: {
        item: { type: Type.STRING, description: 'Name of the wasted product' },
        quantity: { type: Type.STRING, description: 'Amount wasted (e.g., 2kg, 5 liters)' },
        reason: { type: Type.STRING, description: 'Reason for waste (burned, expired, spilled)' }
      },
      required: ['item']
    }
  },
  {
    name: 'addToOrderList',
    parameters: {
      type: Type.OBJECT,
      description: 'Adds an item to the shortages/shopping list (built-in "Braki" tab only).',
      properties: {
        item: { type: Type.STRING, description: 'Item name to order' },
        quantity: { type: Type.STRING, description: 'Quantity needed' }
      },
      required: ['item']
    }
  },
  {
    name: 'addToProductionPlan',
    parameters: {
      type: Type.OBJECT,
      description: 'Records items consumed or used during the cooking process.',
      properties: {
        task: { type: Type.STRING, description: 'Description of what was consumed or used up' }
      },
      required: ['task']
    }
  },
  {
    name: 'addToTomorrowPlan',
    parameters: {
      type: Type.OBJECT,
      description: 'Adds a task or note specifically intended for tomorrow or the next shift.',
      properties: {
        task: { type: Type.STRING, description: 'Task or note content for tomorrow' }
      },
      required: ['task']
    }
  }
];

export const isCustomTab = (tab: TabConfig): boolean => isCustomTabId(tab.id);

const normalizeTabName = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

export const getCustomTabs = (tabs: TabConfig[]): TabConfig[] =>
  tabs.filter(t => t.isVisible && isCustomTab(t));

export const findCustomTabByName = (
  tabs: TabConfig[],
  tabName: string | undefined,
  lang: Language
): TabConfig | undefined => {
  if (!tabName?.trim()) return undefined;
  const search = normalizeTabName(tabName);
  const customTabs = getCustomTabs(tabs);

  return customTabs.find(tab => {
    const variants = getTabTitleVariants(tab).map(normalizeTabName);
    const displayTitle = normalizeTabName(getTabTitle(tab, lang));
    return variants.some((variant) =>
      variant === search ||
      displayTitle === search ||
      variant.includes(search) ||
      search.includes(variant)
    );
  });
};

const buildCustomTabFunction = (customTabs: TabConfig[], lang: Language): FunctionDeclaration | null => {
  if (customTabs.length === 0) return null;

  const tabNames = customTabs.map(tab => getTabTitle(tab, lang));

  return {
    name: 'addToCustomTab',
    parameters: {
      type: Type.OBJECT,
      description: 'Saves a note to a user-defined custom tab when the chef explicitly names that tab.',
      properties: {
        tabName: {
          type: Type.STRING,
          enum: tabNames,
          description: 'Exact name of the custom tab mentioned by the chef'
        },
        content: { type: Type.STRING, description: 'Note content to save' },
        quantity: { type: Type.STRING, description: 'Optional quantity' }
      },
      required: ['tabName', 'content']
    }
  };
};

export const buildVoiceFunctions = (tabs: TabConfig[], lang: Language): FunctionDeclaration[] => {
  const customFn = buildCustomTabFunction(getCustomTabs(tabs), lang);
  return customFn ? [...BUILT_IN_FUNCTIONS, customFn] : [...BUILT_IN_FUNCTIONS];
};

const customTabsInstruction: Record<Language, (lines: string) => string> = {
  pl: (lines) => `
DODATKOWE ZAKŁADKI UŻYTKOWNIKA (używaj WYŁĄCZNIE addToCustomTab, NIE addToOrderList):
${lines}

WAŻNE: Gdy kucharz mówi "zapisz w [nazwa zakładki]", "dodaj do [nazwa zakładki]" lub wymienia nazwę jednej z powyższych zakładek — użyj addToCustomTab z odpowiednim tabName. Nie traktuj tych zakładek jak "Braki".`,
  en: (lines) => `
USER-DEFINED CUSTOM TABS (use addToCustomTab ONLY, NOT addToOrderList):
${lines}

IMPORTANT: When the chef says "save to [tab name]" or names one of the tabs above, call addToCustomTab with the matching tabName.`,
  ua: (lines) => `
КОРИСТУВАЦЬКІ ВКЛАДКИ (використовуй addToCustomTab, НЕ addToOrderList):
${lines}

ВАЖЛИВО: Коли кухар каже "запиши в [назва вкладки]" — викликай addToCustomTab з відповідним tabName.`
};

export const buildSystemInstruction = (lang: Language, tabs: TabConfig[]): string => {
  const base = translations[lang].systemInstruction;
  const customTabs = getCustomTabs(tabs);

  if (customTabs.length === 0) return base;

  const lines = customTabs
    .map((tab, index) => {
      const title = getTabTitle(tab, lang);
      return `${index + 6}. "${title}" / "zapisz w ${title}" / "dodaj do ${title}" -> addToCustomTab (tabName: "${title}")`;
    })
    .join('\n');

  return `${base}\n${customTabsInstruction[lang](lines)}`;
};

export function mapFunctionCallToNote(
  name: string,
  args: Record<string, string | undefined>,
  tabs: TabConfig[],
  lang: Language,
): NewKitchenNote | null {
  switch (name) {
    case 'createAlert':
      return {
        type: NoteType.ALERT,
        content: args.message || '',
        metadata: {
          severity: args.severity as 'low' | 'medium' | 'high' | undefined,
        },
      };
    case 'recordWaste':
      return {
        type: NoteType.WASTE,
        content: args.item || '',
        metadata: { quantity: args.quantity, reason: args.reason },
      };
    case 'addToOrderList':
      return {
        type: NoteType.ORDER,
        content: args.item || '',
        metadata: { item: args.item, quantity: args.quantity },
      };
    case 'addToProductionPlan':
      return {
        type: NoteType.PRODUCTION,
        content: args.task || '',
      };
    case 'addToTomorrowPlan':
      return {
        type: NoteType.TOMORROW,
        content: args.task || '',
      };
    case 'addToCustomTab': {
      const matchedTab = findCustomTabByName(tabs, args.tabName, lang);
      if (!matchedTab) return null;
      const metadata: NewKitchenNote['metadata'] = {};
      if (args.quantity) metadata.quantity = args.quantity;
      return {
        type: matchedTab.id,
        content: args.content || '',
        metadata,
      };
    }
    default:
      return null;
  }
};
