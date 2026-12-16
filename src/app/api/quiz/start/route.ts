import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { readJson, withUser } from '@/lib/api/http';
import { badRequest, forbidden } from '@/lib/api/errors';
import { AUTH_COOKIE, authCookieOptions, generateToken, getUserById } from '@/lib/auth';
import { getQuizModeConfig } from '@/lib/quiz-mode-config';
import { quizQuestions } from '@/lib/questions';
import { pickQuestions, startTestingSession } from '@/lib/quiz/testing-session';

// Testing: a server-side attempt; the browser gets the questions without answer keys.
// Training: practice with instant feedback, nothing is recorded, so the questions include their keys.
export const POST = withUser(async (request, user) => {
  const { mode } = await readJson(request);
  if (mode === 'testing') {
    // Renew the login when a test starts. A login from the day before could otherwise expire
    // during the test, and the submit would then be refused and the answers lost.
    const current = await getUserById(user.id);
    if (!current) throw forbidden('Your account is not active');
    const test = await startTestingSession(user.id);
    const response = NextResponse.json({ success: true, mode, config: getQuizModeConfig('testing'), ...test });
    response.cookies.set(AUTH_COOKIE, generateToken(current), authCookieOptions);
    return response;
  }
  if (mode === 'training') {
    return NextResponse.json({
      success: true,
      mode,
      config: getQuizModeConfig('training'),
      sessionId: `training-${Date.now()}-${randomInt(1e9)}`,
      // Training goes through the whole bank, shuffled, so students can practise every question.
      questions: pickQuestions(quizQuestions.length),
      timeLimit: null,
    });
  }
  throw badRequest('mode must be "training" or "testing"');
});
