import { z } from "zod";

export const selectionSchema = z.object({ sheetId: z.uuid(), sheetKind: z.enum(["chapter", "subject"]), mode: z.enum(["qcm", "exercise"]) });
const questionSchema = z.object({ prompt: z.string().min(1).max(3000), topic: z.string().min(1).max(200), options: z.array(z.string().min(1).max(1000)).max(4), correctIndex: z.number().int().min(0).max(3).nullable(), expected: z.string().min(1).max(5000), explanation: z.string().min(1).max(5000) });
export const practiceSchema = z.object({ title: z.string().min(1).max(200), questions: z.array(questionSchema).min(1).max(10) });
export type PracticeContent = z.infer<typeof practiceSchema>;
export function validatePractice(value: unknown, mode: "qcm" | "exercise") {
  const content = practiceSchema.parse(value);
  if (mode === "qcm" && (content.questions.length !== 10 || content.questions.some(q => q.options.length !== 4 || q.correctIndex === null))) throw new Error("Le QCM doit contenir dix questions à quatre choix.");
  if (mode === "exercise" && content.questions.some(q => q.options.length !== 0 || q.correctIndex !== null)) throw new Error("Exercice invalide.");
  return content;
}
export function publicPractice(content: PracticeContent) {
  return { title: content.title, questions: content.questions.map(({ prompt, topic, options }) => ({ prompt, topic, options })) };
}
export const correctionSchema = z.object({ summary: z.string().min(1).max(5000), mastered: z.array(z.string().min(1).max(1000)).max(15), reinforce: z.array(z.string().min(1).max(1000)).max(15), details: z.array(z.object({ feedback: z.string().min(1).max(3000), points: z.number().min(0).max(1) })).min(1).max(10) });
export const submissionSchema = z.object({ practiceId: z.uuid(), attemptId: z.uuid(), answers: z.array(z.string().trim().min(1).max(5000)).min(1).max(10) });
export function validateAnswers(content: PracticeContent, mode: string, answers: string[]) {
  if (answers.length !== content.questions.length) throw new Error("Réponds à toutes les questions.");
  if (mode === "qcm" && answers.some((answer) => !/^[0-3]$/.test(answer))) throw new Error("Choix invalide.");
}
export function qcmScore(content: PracticeContent, answers: string[]) {
  return content.questions.reduce((score, q, i) => score + (String(q.correctIndex) === answers[i] ? 1 : 0), 0);
}
