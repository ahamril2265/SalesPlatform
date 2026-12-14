import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { LANG_COOKIE, DICTS, makeT } from "./i18n";
import { getSettings } from "./settings";

export const getLang = cache(async () => {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (c && DICTS[c]) return c;
  const s = await getSettings();
  return DICTS[s.defaultLanguage] ? s.defaultLanguage : "en";
});

export const getT = async () => makeT(await getLang());
