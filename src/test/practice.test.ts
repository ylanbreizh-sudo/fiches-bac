import { describe, expect, it } from 'vitest';
import { validatePractice, publicPractice, validateAnswers, qcmScore } from '@/lib/practice-schema';
const question = { prompt: 'Quelle est la vitesse ?', topic: 'Vitesse', options: ['1','2','3','4'], correctIndex: 1, expected: '2', explanation: 'Le calcul donne 2.' };
const qcm = { title: 'Cinématique', questions: Array.from({ length: 10 }, () => ({ ...question })) };
describe('Entraînements', () => {
  it('impose exactement dix questions pour un QCM', () => {
    expect(validatePractice(qcm, 'qcm').questions).toHaveLength(10);
    expect(() => validatePractice({ ...qcm, questions: qcm.questions.slice(0, 9) }, 'qcm')).toThrow();
    expect(() => validatePractice({ ...qcm, questions: [...qcm.questions, question] }, 'qcm')).toThrow();
  });
  it('retire les solutions des questions proposées aux autres visiteurs', () => {
    expect(publicPractice(validatePractice(qcm, 'qcm')).questions[0]).toEqual({ prompt: question.prompt, topic: question.topic, options: question.options });
  });
  it('calcule le score QCM à partir des bonnes réponses et non du jugement IA', () => {
    expect(qcmScore(qcm, ['1','0','1','0','1','0','1','0','1','0'])).toBe(5);
    expect(qcmScore(qcm, Array(10).fill('1'))).toBe(10);
  });
  it('refuse les réponses incomplètes ou les choix hors du QCM', () => {
    expect(() => validateAnswers(qcm, 'qcm', ['1'])).toThrow();
    expect(() => validateAnswers(qcm, 'qcm', Array(10).fill('4'))).toThrow();
    expect(() => validateAnswers(qcm, 'qcm', Array(10).fill('1'))).not.toThrow();
  });
  it('accepte un exercice ouvert avec sa réponse attendue', () => {
    const exercise = { title: 'Calculer une vitesse', questions: [{ ...question, options: [], correctIndex: null }] };
    expect(validatePractice(exercise, 'exercise').questions[0]?.expected).toBe('2');
    expect(() => validatePractice(qcm, 'exercise')).toThrow();
  });
});
