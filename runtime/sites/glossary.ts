import { createFields, key, updateFields } from "../glossary-validation";
import { conflict, readBody, respond, unauthorized } from "../http";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../../db";
import { glossary } from "../../db/schema";
import { getChatGPTUser } from "../../app/chatgpt-auth";
import { termKey } from "../../app/glossary-model";

const columns = { id: glossary.id, word: glossary.word, definition: glossary.definition, revision: glossary.revision };
const invalid = () => respond({ error: "용어와 뜻을 입력하고 글자 수를 확인해 주세요." }, 400);
const duplicate = () => respond({ error: "이미 등록된 용어예요." }, 409);

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const terms = await getDb().select(columns).from(glossary)
    .where(eq(glossary.owner, user.userId)).orderBy(asc(glossary.normalized));
  return respond({ terms });
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = createFields.safeParse(await readBody(request, 20000));
  if (!input.success) return invalid();
  const { id, word, definition } = input.data;
  const owner = user.userId;
  const db = getDb();
  const [term] = await db.insert(glossary).values({
    id, word, normalized: termKey(word), definition, owner, revision: 1,
  }).onConflictDoNothing().returning(columns);
  if (term) return respond({ term }, 201);
  const [existing] = await db.select(columns).from(glossary)
    .where(and(eq(glossary.owner, owner), eq(glossary.id, id)));
  if (!existing) return duplicate();
  return existing.revision === 1 && existing.word === word && existing.definition === definition
    ? respond({ term: existing }) : conflict();
}

export async function PATCH(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = updateFields.safeParse(await readBody(request, 20000));
  if (!input.success) return invalid();
  const { id, revision, word, definition } = input.data;
  try {
    const [term] = await getDb().update(glossary).set({
      word, normalized: termKey(word), definition, revision: revision + 1,
    }).where(and(eq(glossary.owner, user.userId), eq(glossary.id, id), eq(glossary.revision, revision))).returning(columns);
    return term ? respond({ term }) : conflict();
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null;
    if ([error, cause].some((item) => item instanceof Error && item.message.includes("UNIQUE constraint failed: glossary.owner, glossary.normalized"))) {
      return duplicate();
    }
    throw error;
  }
}

export async function DELETE(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = key.safeParse(await readBody(request, 20000));
  if (!input.success) return invalid();
  const [removed] = await getDb().delete(glossary)
    .where(and(eq(glossary.owner, user.userId), eq(glossary.id, input.data.id), eq(glossary.revision, input.data.revision)))
    .returning({ id: glossary.id });
  return removed ? respond({ id: removed.id }) : conflict();
}
