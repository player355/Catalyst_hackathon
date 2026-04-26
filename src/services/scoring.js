/**
 * Rule-Based Aggregation Logic for Hybrid Scoring System
 */

/**
 * Calculates the Per Skill Score based on difficulty weights.
 * Easy: 0.5, Medium: 1.0, Hard: 1.5
 * 
 * Score for a question = sum of rubric points (max 10)
 * Weighted average = sum(score * weight) / sum(weight)
 */
export function calculatePerSkillScore(questions) {
  if (!questions || questions.length === 0) return 0;
  
  let totalWeightedScore = 0;
  let totalWeight = 0;

  const weights = {
    'Easy': 0.5,
    'Medium': 1.0,
    'Hard': 1.5
  };

  questions.forEach(q => {
    const diff = (q.difficulty || 'Medium').charAt(0).toUpperCase() + (q.difficulty || 'medium').slice(1).toLowerCase();
    const weight = weights[diff] || 1.0;
    
    const r = q.rubric || {};
    const score = (r.conceptual || 0) + (r.practical || 0) + (r.depth || 0) + (r.clarity || 0);
    
    totalWeightedScore += (score * weight);
    totalWeight += weight;
  });

  if (totalWeight === 0) return 0;
  // Return score out of 10, rounded to 1 decimal
  return Math.round((totalWeightedScore / totalWeight) * 10) / 10;
}

/**
 * Calculates Confidence Score based on number of questions and variance.
 * High: low variance, multiple strong answers
 */
export function calculateConfidence(questions) {
  if (!questions || questions.length === 0) return "Low (No data)";
  if (questions.length === 1) return "Low (Single question)";
  
  const scores = questions.map(q => {
    const r = q.rubric || {};
    return (r.conceptual || 0) + (r.practical || 0) + (r.depth || 0) + (r.clarity || 0);
  });
  
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / scores.length;
  
  if (questions.length >= 3 && variance <= 3) return "High";
  if (questions.length >= 2 && variance <= 5) return "Medium";
  return "Low";
}

/**
 * Calculates Final Overall Score weighted by JD importance.
 * Required skills: high weight (0.4)
 * Optional skills: low weight (0.1)
 */
export function calculateOverallScore(skillEvaluations, parsedSkills) {
  if (!skillEvaluations || skillEvaluations.length === 0) return 0;

  let totalWeightedScore = 0;
  let totalWeight = 0;

  skillEvaluations.forEach(evalData => {
    const skillName = evalData.skill;
    const parsedSkill = parsedSkills.find(s => s.skill.toLowerCase() === skillName.toLowerCase() || s.skill.includes(skillName) || skillName.includes(s.skill));
    
    // Default to required if not explicitly optional
    const importance = parsedSkill?.importance?.toLowerCase() === 'optional' ? 'optional' : 'required';
    
    // Assign weight based on importance
    const weight = importance === 'optional' ? 0.1 : 0.4;
    
    const skillScore = calculatePerSkillScore(evalData.questions);
    
    totalWeightedScore += (skillScore * weight);
    totalWeight += weight;
  });

  if (totalWeight === 0) return 0;
  
  // Return percentage out of 100
  return Math.round((totalWeightedScore / totalWeight) * 10);
}
