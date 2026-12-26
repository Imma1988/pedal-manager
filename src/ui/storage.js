import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStorage } from '../storage';

// Liga a gravação ao armazenamento da app.
const storage = createStorage(AsyncStorage);
export const saveGame = storage.saveGame;
export const loadGame = storage.loadGame;
export const clearGame = storage.clearGame;
export const loadStatus = storage.loadStatus;
export const listSaves = storage.listSaves;
export { MAIN_SLOT, newSlotId } from '../storage';
