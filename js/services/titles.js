import { getFirestoreSdk } from '../core/firebase.js';
import { loadCachedResource, invalidateCachedResource } from '../core/data-cache.js';
import { tryLoadStaticData } from '../core/static-data.js';

const TITLES_CACHE_KEY = 'catalogTitles';

/** Возвращает общий каталог из session-кэша, статического снимка или Firestore. */
export function loadTitles({ forceRefresh = false } = {}) {
  return loadCachedResource(TITLES_CACHE_KEY, async () => {
    const snapshot = await tryLoadStaticData('titles', Array.isArray);
    if (snapshot) return snapshot;

    const { db, collection, getDocs, query, orderBy, documentId, startAfter, limit } = await getFirestoreSdk();
    const titlesRef = collection(db, 'titles');
    const pageSize = 200; // Совпадает с публичным лимитом list в правилах Firestore.
    const titles = [];
    let lastDocument = null;

    // Публичные правила разрешают list только с limit <= 200.
    // Читаем каталог постранично, чтобы запасной путь работал так же, как актуальный сайт.
    while (true) {
      const constraints = [orderBy(documentId())];
      if (lastDocument) constraints.push(startAfter(lastDocument));
      constraints.push(limit(pageSize));

      const pageQuery = query(titlesRef, ...constraints);
      const pageSnapshot = await getDocs(pageQuery);
      titles.push(...pageSnapshot.docs.map((document) => ({ ...document.data(), id: document.id })));

      if (pageSnapshot.size < pageSize) break;
      lastDocument = pageSnapshot.docs[pageSnapshot.docs.length - 1];
    }

    return titles;
  }, { forceRefresh, validate: Array.isArray });
}

export function invalidateTitlesCache() {
  return invalidateCachedResource(TITLES_CACHE_KEY);
}
