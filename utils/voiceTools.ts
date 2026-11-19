import { Language, NewKitchenNote, NoteType, TabConfig } from '../types';
import { getTabTitleVariants, isCustomTabId } from './localization';
import { getTabTitle, translations } from '../translations';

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
