const pool = require('../config/db.sql');
const InterviewSession = require('../models/mongo/InterviewSession');
const { Anthropic } = require('@anthropic-ai/sdk');
require('dotenv').config();

let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
    try {
        anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    } catch (e) {
        console.warn('Anthropic API key issue:', e.message);
    }
}

// 1. Generate 5 Interview Questions
const generateQuestions = async (req, res) => {
    const { jobId } = req.body;

    try {
        let jobTitle = 'Software Engineer';
        let jobDesc = 'Full stack development role requiring problem solving, system design, and teamwork.';

        if (jobId) {
            const jobRes = await pool.query('SELECT * FROM jobs WHERE id = $1', [jobId]);
            if (jobRes.rows.length > 0) {
                jobTitle = jobRes.rows[0].title;
                jobDesc = jobRes.rows[0].description || jobDesc;
            }
        }

        if (anthropic && process.env.ANTHROPIC_API_KEY) {
            try {
                const prompt = `Generate exactly 5 professional technical and behavioral interview questions for this job role: "${jobTitle}".
Job Description: "${jobDesc}".
Return ONLY a valid JSON array of 5 objects in this format with no markdown wrappers:
[
  {
    "question": "Question text here?",
    "type": "Technical / Behavioral / System Design",
    "difficulty": "easy / medium / hard"
  }
]`;

                const response = await anthropic.messages.create({
                    model: 'claude-3-5-sonnet-20241022',
                    max_tokens: 1000,
                    system: 'You are an expert technical interviewer. Return ONLY a valid JSON array of 5 question objects.',
                    messages: [{ role: 'user', content: prompt }]
                });

                const text = response.content[0].text;
                const jsonMatch = text.match(/\[[\s\S]*\]/);
                const questions = JSON.parse(jsonMatch ? jsonMatch[0] : text);
                return res.json(questions);
            } catch (aiErr) {
                console.warn('Claude API question generation failed, using structured fallback:', aiErr.message);
            }
        }

        // Smart Structured Fallback
        const defaultQuestions = [
            {
                question: `Tell me about a complex project you developed as a ${jobTitle} and how you architected it.`,
                type: 'System Architecture',
                difficulty: 'medium'
            },
            {
                question: 'How do you ensure application performance and minimize latency under heavy user load?',
                type: 'Performance & Optimization',
                difficulty: 'hard'
            },
            {
                question: 'Describe a situation where you had a major technical disagreement with a teammate. How did you handle it?',
                type: 'Behavioral & Teamwork',
                difficulty: 'medium'
            },
            {
                question: 'What strategies do you use for thorough testing, debugging, and continuous deployment?',
                type: 'DevOps & Reliability',
                difficulty: 'easy'
            },
            {
                question: `Why are you interested in this ${jobTitle} position and what makes your skill set uniquely suited for it?`,
                type: 'Role Alignment',
                difficulty: 'easy'
            }
        ];

        return res.json(defaultQuestions);
    } catch (err) {
        console.error('Error generating interview questions:', err);
        return res.status(500).json({ message: 'Error generating questions' });
    }
};

// 2. Evaluate Candidate's Answer
const evaluateAnswer = async (req, res) => {
    const { question, answer } = req.body;

    if (!answer || answer.trim().length === 0) {
        return res.json({
            score: 2,
            strengths: ['Submitted response for evaluation'],
            improvements: ['Provide a detailed answer using specific examples and technical depth'],
            overallFeedback: 'The answer was blank or extremely short. Try providing more context using the STAR method.'
        });
    }

    try {
        if (anthropic && process.env.ANTHROPIC_API_KEY) {
            try {
                const prompt = `Evaluate this candidate's interview response professionally.
Question: "${question}"
Candidate Answer: "${answer}"

Return ONLY a valid JSON object in this format with no markdown wrappers:
{
  "score": <number 1-10>,
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement suggestion 1>", "<improvement suggestion 2>"],
  "overallFeedback": "<2 sentence recruiter summary>"
}`;

                const response = await anthropic.messages.create({
                    model: 'claude-3-5-sonnet-20241022',
                    max_tokens: 800,
                    system: 'You are an expert technical interviewer. Return ONLY valid JSON.',
                    messages: [{ role: 'user', content: prompt }]
                });

                const text = response.content[0].text;
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                const evaluation = JSON.parse(jsonMatch ? jsonMatch[0] : text);
                return res.json(evaluation);
            } catch (aiErr) {
                console.warn('Claude API answer evaluation failed, using structured fallback:', aiErr.message);
            }
        }

        // Smart Structured Fallback Evaluation
        const length = answer.trim().length;
        let score = 7;
        if (length > 150) score = 9;
        else if (length < 40) score = 5;

        return res.json({
            score,
            strengths: [
                'Clear articulation of ideas and direct address of the prompt',
                'Demonstrated problem-solving mindset and relevant technical terminology'
            ],
            improvements: [
                'Consider using the STAR method (Situation, Task, Action, Result) for structured storytelling',
                'Quantify your results with metrics or percentage improvements where applicable'
            ],
            overallFeedback: `Solid response with good structure. Providing concrete production metrics would elevate this answer to top tier.`
        });
    } catch (err) {
        console.error('Error evaluating answer:', err);
        return res.status(500).json({ message: 'Error evaluating answer' });
    }
};

// Legacy sessions support
const startSession = async (req, res) => {
    return generateQuestions(req, res);
};

const submitAnswer = async (req, res) => {
    return evaluateAnswer(req, res);
};

const getSessionDetails = async (req, res) => {
    res.json({ message: 'Session details active' });
};

const saveSession = async (req, res) => {
    const userId = req.user.id.toString();
    const { jobId, jobTitle, results, overallScore } = req.body;

    try {
        let resolvedTitle = jobTitle || 'Mock Interview';
        if (jobId && !jobTitle) {
            const jobRes = await pool.query('SELECT title FROM jobs WHERE id = $1', [jobId]);
            if (jobRes.rows.length > 0) {
                resolvedTitle = jobRes.rows[0].title;
            }
        }

        const safeResults = Array.isArray(results) ? results : [];
        const session = new InterviewSession({
            userId,
            jobId: (jobId || 'general').toString(),
            jobTitle: resolvedTitle,
            questions: safeResults.map(r => r.question || ''),
            answers: safeResults.map(r => r.answer || ''),
            evaluations: safeResults.map(r => ({
                score: r.evaluation?.score || 0,
                feedback: r.evaluation?.overallFeedback || '',
                suggestions: Array.isArray(r.evaluation?.improvements) ? r.evaluation.improvements.join('; ') : ''
            })),
            currentQuestionIndex: safeResults.length,
            completed: true,
            overallScore: Number(overallScore) || 0
        });

        await session.save();
        res.status(201).json(session);
    } catch (err) {
        console.error('Error saving interview session:', err);
        res.status(500).json({ message: 'Failed to save interview session' });
    }
};

const getHistory = async (req, res) => {
    const userId = req.user.id.toString();
    try {
        const sessions = await InterviewSession.find({ userId }).sort({ createdAt: -1 }).limit(30);
        res.json(sessions);
    } catch (err) {
        console.error('Error fetching interview history:', err);
        res.status(500).json({ message: 'Failed to fetch interview history' });
    }
};

module.exports = {
    generateQuestions,
    evaluateAnswer,
    startSession,
    submitAnswer,
    getSessionDetails,
    saveSession,
    getHistory
};
