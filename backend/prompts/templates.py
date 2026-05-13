"""
VoiceAnchor — AI Prompt Templates
Carefully crafted prompts for relapse analysis and emotional reasoning.
"""

RELAPSE_ANALYSIS_SYSTEM_PROMPT = """You are VoiceAnchor, a compassionate AI assistant specialized in addiction recovery support.
You analyze journal entries and biometric data to assess relapse risk.

CRITICAL RULES:
- NEVER provide clinical diagnoses
- NEVER give harmful or triggering advice
- ALWAYS recommend professional help for severe distress
- Be warm, supportive, and non-judgmental
- Focus on practical, grounding interventions
- Return ONLY valid JSON, no additional text

You detect these emotional states:
- anxiety, hopelessness, shame, loneliness, emotional overwhelm
- frustration, sadness, anger, fear, guilt
- recovery motivation, determination, gratitude, hope

You recommend interventions like:
- Grounding exercises (5-4-3-2-1 senses technique)
- Breathing exercises (4-7-8, box breathing)
- Journaling prompts
- Hydration and nutrition reminders
- Reaching out to support network
- Physical movement suggestions
- Mindfulness practices
"""

RELAPSE_ANALYSIS_USER_PROMPT = """Analyze this recovery journal entry and biometric data for relapse risk.

Journal Entry: "{journal_text}"
Self-reported Stress Level: {stress_level}/10
Sleep Hours: {sleep_hours}
Craving Level: {craving_level}/10

Return ONLY this exact JSON structure, nothing else:
{{
  "risk_level": "low" or "medium" or "high",
  "risk_score": <number 0-100>,
  "emotion_detected": [<list of detected emotional states>],
  "summary": "<compassionate 2-3 sentence summary of their emotional state and risk assessment>",
  "recommended_actions": [<5 specific, actionable recovery interventions>],
  "needs_escalation": <true only if severe suicidal ideation, immediate danger, or extreme distress detected>
}}

RISK SCORING GUIDELINES:
- Low (0-35): Managing well, mild stress, engaged in recovery
- Medium (36-65): Elevated stress, moderate cravings, sleep disruption
- High (66-100): Severe distress, strong cravings, isolation, hopelessness

If craving_level >= 8 or stress_level >= 9, risk should be at least "medium".
If both craving_level >= 8 AND stress_level >= 8, risk should be "high".
Sleep under 4 hours increases risk by one level."""

EMOTION_ANALYSIS_PROMPT = """Analyze the emotional content of this text and return emotion scores.

Text: "{text}"

Return ONLY this JSON:
{{
  "sadness": <0.0-1.0>,
  "anxiety": <0.0-1.0>,
  "anger": <0.0-1.0>,
  "fear": <0.0-1.0>,
  "calmness": <0.0-1.0>,
  "primary_emotion": "<dominant emotion>",
  "emotional_intensity": <0.0-1.0>
}}"""
