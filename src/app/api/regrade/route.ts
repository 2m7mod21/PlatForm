import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

function normalizeArabic(text: string) {
    if (!text) return "";
    return text.toString().trim().toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ي/g, 'ى');
}

function normalizeAnswer(ans: any) {
    if (ans === undefined || ans === null) return "";
    const lower = ans.toString().trim().toLowerCase();
    if (lower === "true" || lower === "1" || lower === "صح" || lower === "صحيح" || lower === "t") return "true";
    if (lower === "false" || lower === "0" || lower === "خطأ" || lower === "خطا" || lower === "f") return "false";
    return lower;
}

function isMcqCorrect(studentAns: any, correctAns: any, options: any) {
    if (studentAns === undefined || studentAns === null || correctAns === undefined || correctAns === null) return false;
    
    const sStr = normalizeArabic(studentAns.toString());
    const cStr = normalizeArabic(correctAns.toString());
    if (sStr === cStr) return true;
    
    let parsedOptions = options;
    if (typeof options === 'string') {
        try { parsedOptions = JSON.parse(options); } catch (e) {}
    }
    if (!parsedOptions || !Array.isArray(parsedOptions) || parsedOptions.length === 0) return false;
    
    const getOptText = (opt: any) => {
        if (typeof opt === 'string') return normalizeArabic(opt);
        if (opt && typeof opt === 'object' && opt.text_ar) return normalizeArabic(opt.text_ar.toString());
        return '';
    };
    
    const resolveToIndex = (val: string) => {
        const idx = parseInt(val);
        if (!isNaN(idx) && String(idx) === val && idx >= 0 && idx < parsedOptions.length) return idx;
        const foundIdx = parsedOptions.findIndex((opt: any) => getOptText(opt) === val);
        if (foundIdx !== -1) return foundIdx;
        return -1;
    };
    
    const studentIdx = resolveToIndex(sStr);
    const correctIdx = resolveToIndex(cStr);
    if (studentIdx !== -1 && correctIdx !== -1) return studentIdx === correctIdx;
    
    const resolveToText = (val: string) => {
        const idx = parseInt(val);
        if (!isNaN(idx) && String(idx) === val && idx >= 0 && idx < parsedOptions.length) {
            return getOptText(parsedOptions[idx]);
        }
        return val;
    };
    
    return resolveToText(sStr) === resolveToText(cStr);
}

function getDisplayText(val: any, type: string, options: any) {
    if (val === undefined || val === null || val === "") return "لم يتم الحل";
    const sVal = val.toString().trim();
    
    if (type === 'true_false') {
        const n = normalizeAnswer(sVal);
        return n === 'true' ? "صح" : n === 'false' ? "خطأ" : sVal;
    }
    
    if (type === 'essay') return sVal;
    
    let parsedOptions = options;
    if (typeof options === 'string') {
        try { parsedOptions = JSON.parse(options); } catch (e) {}
    }
    
    if (parsedOptions && Array.isArray(parsedOptions)) {
        const idx = parseInt(sVal);
        if (!isNaN(idx) && String(idx) === sVal && idx >= 0 && idx < parsedOptions.length) {
            const opt = parsedOptions[idx];
            return typeof opt === 'string' ? opt : (opt.text_ar || sVal);
        }
    }
    return sVal;
}

export async function GET() {
  const admin = createAdminClient();
  const { data: attempts } = await admin.from('quiz_attempts').select('*');
  let fixedCount = 0;
  let logs = [];
  
  if (!attempts) return NextResponse.json({ msg: "no attempts" });
  
  for (const attempt of attempts) {
    const { data: questions } = await admin.from('questions').select('*').eq('quiz_id', attempt.quiz_id);
    if (!questions || questions.length === 0) continue;
    
    let newScore = 0;
    const newResults: any = {};
    const answers = attempt.answers || {};
    
    for (const q of questions) {
       const studentAns = answers[q.id];
       let correct: boolean | null = null;
       
       if (studentAns === undefined || studentAns === null) {
          newResults[q.id] = {
             is_correct: false,
             earned_points: 0,
             student_answer_text: "لم يتم الحل",
             correct_answer_text: getDisplayText(q.correct_answer, q.type, q.options)
          };
          continue;
       }
       
       if (q.type === 'mcq') {
           correct = isMcqCorrect(studentAns, q.correct_answer, q.options);
           if (correct) newScore += Number(q.points || 1);
       } else if (q.type === 'true_false') {
           const normalizedStudent = normalizeAnswer(studentAns);
           const normalizedCorrect = normalizeAnswer(q.correct_answer);
           correct = normalizedStudent !== "" && normalizedCorrect !== "" && normalizedStudent === normalizedCorrect;
           if (correct) newScore += Number(q.points || 1);
       }
       
       newResults[q.id] = {
           is_correct: q.type === 'essay' ? null : correct,
           earned_points: correct ? Number(q.points || 1) : 0,
           student_answer_text: getDisplayText(studentAns, q.type, q.options),
           correct_answer_text: getDisplayText(q.correct_answer, q.type, q.options)
       };
    }
    
    if (newScore !== attempt.total_score || JSON.stringify(newResults) !== JSON.stringify(attempt.question_results)) {
        logs.push(`Fixing attempt ${attempt.id}: Score changes from ${attempt.total_score} -> ${newScore}`);
        await admin.from('quiz_attempts').update({
           total_score: newScore,
           question_results: newResults
        }).eq('id', attempt.id);
        fixedCount++;
    }
  }
  
  return NextResponse.json({ fixedCount, logs });
}
