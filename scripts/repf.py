import sys

filepath = r'c:\Users\M7mod\Desktop\manasa\src\app\(admin)\admin\quizzes\page.tsx'
with open(filepath, 'r', encoding='utf-8') as f:
    text = f.read()

target = "                              </div>\n                           )}\n                       </motion.div>"

# Fix the target spacing if it uses \r\n
target2 = target.replace("\n", "\r\n")

replacement = target + """

                           {q.type === 'true_false' && (
                              <div className="grid grid-cols-2 gap-4">
                                 {([{value: 'true', label: 'صحيح ✅'}, {value: 'false', label: 'خطأ ❌'}]).map(opt => {
                                    const normalizedCorrect = (() => {
                                       const ca = q.correct_answer?.toString().trim().toLowerCase();
                                       if (ca === 'true' || ca === '1' || ca === 'صح' || ca === 'صحيح' || ca === 't') return 'true';
                                       if (ca === 'false' || ca === 'خطأ' || ca === 'خطا' || ca === 'f') return 'false';
                                       if (ca === '0' && q.options?.[0]?.includes('صواب')) return 'true';
                                       if (ca === '1') return 'false';
                                       if (ca === '0') return 'true';
                                       return ca || '';
                                    })();
                                    const isSelected = normalizedCorrect === opt.value;
                                    return (
                                       <button
                                          key={opt.value}
                                          onClick={() => { const n = [...questions]; n[idx].correct_answer = opt.value; n[idx].options = null; setQuestions(n); }}
                                          className={cn(
                                             "p-6 rounded-2xl border-2 font-black text-lg text-center transition-all",
                                             isSelected
                                                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 shadow-sm"
                                                : "border-slate-100 dark:border-slate-800 text-slate-500 hover:border-slate-200"
                                          )}
                                       >
                                          {opt.label}
                                       </button>
                                    );
                                 })}
                              </div>
                           )}"""

replacement2 = replacement.replace("\n", "\r\n")

if target in text:
    new_text = text.replace(target, replacement)
    print('Found unix line endings and replaced.')
elif target2 in text:
    new_text = text.replace(target2, replacement2)
    print('Found windows line endings and replaced.')
else:
    print('Could not find target block.')
    sys.exit(1)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(new_text)

print('Updated successfully.')
