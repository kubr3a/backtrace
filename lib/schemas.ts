import { z } from "zod";

export const classificationSchema = z.array(
  z.object({
    index: z.number(),
    academic: z.boolean(),
    courseCode: z.string().nullable(),
    courseName: z.string().nullable(),
    topic: z.string().nullable(),
    summary: z.string(),
  })
);
export type Classification = z.infer<typeof classificationSchema>;

export const noteSchema = z.object({
  title: z.string(),
  markdown: z.string(),
  misconceptions: z.array(
    z.object({
      description: z.string(),
      evidence: z.string(),
    })
  ),
});
export type GeneratedNote = z.infer<typeof noteSchema>;

export const agentDecisionSchema = z.object({
  action: z.enum(["search_history", "log_misconception", "add_study_plan_item", "respond"]),
  args: z.record(z.string(), z.unknown()),
});
export type AgentDecision = z.infer<typeof agentDecisionSchema>;

export const smartSearchSchema = z.object({
  results: z.array(
    z.object({
      conversationId: z.string(),
      reason: z.string(),
    })
  ),
});
