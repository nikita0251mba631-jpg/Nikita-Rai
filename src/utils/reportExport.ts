import { jsPDF } from 'jspdf';
import type { AdvisorReport, DatasetProfile, GeminiModelId } from '../types';

export function buildMarkdownReport(
  profile: DatasetProfile,
  report: AdvisorReport,
  model: GeminiModelId,
  businessContext?: string
): string {
  const lines: string[] = [];

  lines.push(`# AI-Powered Data Analytics Advisor Report`);
  lines.push(`- **Dataset:** ${profile.fileName}${profile.sheetName ? ` (Sheet: ${profile.sheetName})` : ''}`);
  lines.push(`- **Dimensions:** ${profile.quality.totalRows.toLocaleString()} rows × ${profile.quality.totalColumns} columns`);
  lines.push(`- **Data Quality Score:** ${profile.quality.dataQualityScore}/100`);
  lines.push(`- **Model:** ${model}`);
  lines.push(`- **Generated:** ${new Date().toLocaleString()}`);
  if (businessContext?.trim()) {
    lines.push(`- **Business Context:** ${businessContext.trim()}`);
  }
  lines.push('');

  lines.push(`## 1. Dataset Overview`);
  lines.push(`- **Likely Domain:** ${report.datasetOverview.likelyDomain}`);
  lines.push(`- **Granularity:** ${report.datasetOverview.granularity}`);
  lines.push('');
  lines.push(report.datasetOverview.summary);
  lines.push('');
  if (report.datasetOverview.keyObservations.length > 0) {
    lines.push(`### Key Observations`);
    report.datasetOverview.keyObservations.forEach((obs) => lines.push(`- ${obs}`));
    lines.push('');
  }

  lines.push(`## 2. Data Quality & Preprocessing`);
  lines.push(`**Local Score Explanation:** ${profile.quality.scoreExplanation}`);
  lines.push('');
  if (report.dataQuality.missingValueIssues.length > 0) {
    lines.push(`### Missing Value Issues`);
    report.dataQuality.missingValueIssues.forEach((item) => lines.push(`- ${item}`));
    lines.push('');
  }
  if (report.dataQuality.otherIssues.length > 0) {
    lines.push(`### Other Data Quality Issues`);
    report.dataQuality.otherIssues.forEach((item) => lines.push(`- ${item}`));
    lines.push('');
  }
  if (report.dataQuality.preprocessingSteps.length > 0) {
    lines.push(`### Recommended Preprocessing Steps`);
    report.dataQuality.preprocessingSteps.forEach((step, i) => {
      lines.push(`${i + 1}. **${step.step}** (Columns: ${step.columns.join(', ') || 'All'})`);
      lines.push(`   - *Suggested Method:* ${step.suggestedMethod}`);
      lines.push(`   - *Reason:* ${step.reason}`);
    });
    lines.push('');
  }

  if (report.featureEngineering.length > 0) {
    lines.push(`## 3. Feature Engineering Ideas`);
    report.featureEngineering.forEach((fe) => {
      lines.push(`- **${fe.idea}** (${fe.columns.join(', ') || 'Derived'}): ${fe.benefit}`);
    });
    lines.push('');
  }

  lines.push(`## 4. Analytical Objectives & Ranked Algorithms`);
  report.analyticalObjectives.forEach((obj, idx) => {
    lines.push(`### Objective ${idx + 1}: ${obj.objective}`);
    lines.push(`- **Problem Type:** ${obj.problemType}`);
    lines.push(`- **Target Variable:** ${obj.targetVariable ?? 'None (Unsupervised)'}`);
    lines.push(`- **Input Variables:** ${obj.inputVariables.join(', ')}`);
    lines.push(`- **Business Value:** ${obj.businessValue}`);
    lines.push(`- **Best Algorithm:** ${obj.bestAlgorithm.name} — ${obj.bestAlgorithm.justification}`);
    lines.push(`- **Evaluation Metrics:** ${obj.evaluationMetrics.join(', ')}`);
    lines.push(`- **Validation Strategy:** ${obj.validationStrategy}`);
    lines.push('');
    lines.push(`| Rank | Algorithm | Score | Complexity | Why It Fits |`);
    lines.push(`| --- | --- | --- | --- | --- |`);
    obj.algorithmRankings.forEach((alg) => {
      lines.push(
        `| #${alg.rank} | ${alg.algorithm} | ${alg.suitabilityScore}/100 | ${alg.complexity} | ${alg.whyItFits.replace(/\|/g, '/')} |`
      );
    });
    lines.push('');
  });

  if (report.statisticalTechniques.length > 0) {
    lines.push(`## 5. Statistical Techniques`);
    report.statisticalTechniques.forEach((tech) => {
      lines.push(`- **${tech.technique}** (Columns: ${tech.columnsInvolved.join(', ')})`);
      lines.push(`  - *Purpose:* ${tech.purpose}`);
      lines.push(`  - *Interpretation:* ${tech.interpretation}`);
    });
    lines.push('');
  }

  if (report.businessApplications.length > 0) {
    lines.push(`## 6. Business Applications`);
    report.businessApplications.forEach((app) => {
      lines.push(`- **${app.application}** (*Stakeholder:* ${app.stakeholder}) — ${app.expectedOutcome}`);
    });
    lines.push('');
  }

  if (report.limitations.length > 0) {
    lines.push(`## 7. Limitations & Mitigations`);
    report.limitations.forEach((lim) => {
      lines.push(`- **${lim.limitation}**: *Impact:* ${lim.impact} | *Mitigation:* ${lim.mitigation}`);
    });
    lines.push('');
  }

  if (report.risksAndEthics.length > 0) {
    lines.push(`## 8. Risks & Ethics`);
    report.risksAndEthics.forEach((r) => lines.push(`- ${r}`));
    lines.push('');
  }

  if (report.nextSteps.length > 0) {
    lines.push(`## 9. Recommended Next Steps`);
    report.nextSteps.forEach((step, idx) => lines.push(`${idx + 1}. ${step}`));
    lines.push('');
  }

  return lines.join('\n');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeFilename(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9_-]+/gi, '_').toLowerCase() || 'dataset';
}

export function downloadMarkdownReport(
  profile: DatasetProfile,
  report: AdvisorReport,
  model: GeminiModelId,
  businessContext?: string
): void {
  const md = buildMarkdownReport(profile, report, model, businessContext);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(profile.fileName)}_analytics_report.md`);
}

export function downloadJsonReport(
  profile: DatasetProfile,
  report: AdvisorReport,
  model: GeminiModelId,
  businessContext?: string
): void {
  const payload = {
    generatedAt: new Date().toISOString(),
    model,
    businessContext: businessContext || null,
    datasetProfile: profile,
    advisorReport: report,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(profile.fileName)}_analytics_report.json`);
}

export function downloadPdfReport(
  profile: DatasetProfile,
  report: AdvisorReport,
  model: GeminiModelId,
  businessContext?: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addHeading = (text: string, size = 13) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(30, 41, 59);
    const wrapped = doc.splitTextToSize(text, maxWidth);
    doc.text(wrapped, margin, y);
    y += wrapped.length * (size + 4) + 4;
  };

  const addBody = (text: string, indent = 0, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(text, maxWidth - indent);
    ensureSpace(wrapped.length * 14 + 6);
    doc.text(wrapped, margin + indent, y);
    y += wrapped.length * 14 + 4;
  };

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('AI-Powered Data Analytics Advisor', margin, y);
  y += 22;

  addBody(
    `Dataset: ${profile.fileName}${profile.sheetName ? ` (${profile.sheetName})` : ''}  |  ${profile.quality.totalRows.toLocaleString()} rows × ${profile.quality.totalColumns} cols  |  Quality Score: ${profile.quality.dataQualityScore}/100  |  Model: ${model}`
  );
  if (businessContext?.trim()) {
    addBody(`Business Context: ${businessContext.trim()}`);
  }
  y += 8;

  addHeading('1. Dataset Overview');
  addBody(`Domain: ${report.datasetOverview.likelyDomain} | Granularity: ${report.datasetOverview.granularity}`, 0, true);
  addBody(report.datasetOverview.summary);
  report.datasetOverview.keyObservations.forEach((o) => addBody(`• ${o}`, 10));

  y += 6;
  addHeading('2. Data Quality & Preprocessing');
  addBody(`Score Explanation: ${profile.quality.scoreExplanation}`);
  report.dataQuality.preprocessingSteps.forEach((step, idx) => {
    addBody(`${idx + 1}. ${step.step} [${step.columns.join(', ') || 'All'}] — ${step.suggestedMethod}`, 8, true);
    addBody(step.reason, 18);
  });

  y += 6;
  addHeading('3. Analytical Objectives & Top Algorithms');
  report.analyticalObjectives.forEach((obj, idx) => {
    addHeading(`Objective ${idx + 1}: ${obj.objective}`, 11);
    addBody(`Type: ${obj.problemType} | Target: ${obj.targetVariable ?? 'None (Unsupervised)'} | Metrics: ${obj.evaluationMetrics.join(', ')}`, 6);
    addBody(`Best Algorithm: ${obj.bestAlgorithm.name} — ${obj.bestAlgorithm.justification}`, 6, true);
    obj.algorithmRankings.forEach((alg) => {
      addBody(`#${alg.rank} ${alg.algorithm} (${alg.suitabilityScore}/100, ${alg.complexity}): ${alg.whyItFits}`, 14);
    });
    y += 4;
  });

  if (report.statisticalTechniques.length > 0) {
    y += 6;
    addHeading('4. Statistical Techniques');
    report.statisticalTechniques.forEach((st) => {
      addBody(`• ${st.technique} (${st.columnsInvolved.join(', ')}): ${st.purpose} — ${st.interpretation}`, 8);
    });
  }

  if (report.businessApplications.length > 0) {
    y += 6;
    addHeading('5. Business Applications');
    report.businessApplications.forEach((ba) => {
      addBody(`• ${ba.application} [${ba.stakeholder}]: ${ba.expectedOutcome}`, 8);
    });
  }

  if (report.limitations.length > 0) {
    y += 6;
    addHeading('6. Limitations & Mitigations');
    report.limitations.forEach((lim) => {
      addBody(`• ${lim.limitation} — Impact: ${lim.impact} | Mitigation: ${lim.mitigation}`, 8);
    });
  }

  if (report.nextSteps.length > 0) {
    y += 6;
    addHeading('7. Next Steps');
    report.nextSteps.forEach((ns, i) => addBody(`${i + 1}. ${ns}`, 8));
  }

  doc.save(`${sanitizeFilename(profile.fileName)}_analytics_report.pdf`);
}
