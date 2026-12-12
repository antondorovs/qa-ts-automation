import {
  buildReleaseDecision,
  evaluateQualityGate,
  findDurationBudgetBreaches,
  findFailedTests,
  findFlakyTests,
  findNonPassingExecutedTests,
  findReleaseBlockers,
  findRetriedTests,
  findSkippedTests,
  findSlowTests,
  findUntaggedTests,
  summarizeClassification,
  summarizeDurationProfile,
  summarizeDurationBudgetBreaches,
  summarizeDurationHealth,
  summarizeExecutionStability,
  summarizeFailedTests,
  summarizeFailedQualityGateChecks,
  summarizeFlakyTests,
  summarizeNonPassingExecutedTests,
  summarizeQualityGatePolicy,
  summarizeReleaseDecisionActions,
  summarizeReleaseReadiness,
  summarizeRiskHotspots,
  summarizeRetriedTests,
  summarizeSuiteHealth,
  summarizeSuiteHealthStatus,
  summarizeSuitePerformance,
  summarizeSuitePerformanceProfile,
  summarizeSlowTests,
  summarizeReleaseBlockers,
  summarizeSkippedTests,
  summarizeTagCoverage,
  summarizeTagCoverageStatus,
  summarizeTestAreaStatus,
  summarizeTestAreas,
  summarizeUntaggedTests,
  type QaReporterOptions,
  type QaRunReport,
  type QaTestResult,
} from './qa-metrics';
import {
  buildRegressionRiskHotspots,
  buildRegressionRiskSummary,
} from './regression-risk-summary';

export type QaRunMetadata = {
  generatedAt?: string;
  runStatus: QaRunReport['runStatus'];
  durationMs: number;
};

export function buildQaRunReport(
  tests: QaTestResult[],
  metadata: QaRunMetadata,
  options: QaReporterOptions = {},
): QaRunReport {
  const qualityGate = evaluateQualityGate(tests, options.qualityGate);
  const slowTests = findSlowTests(tests, options.slowTestThresholdMs);
  const testAreas = summarizeTestAreas(tests);
  const suiteHealth = summarizeSuiteHealth(tests);
  const suitePerformance = summarizeSuitePerformance(tests, options.slowTestThresholdMs);
  const tagCoverage = summarizeTagCoverage(tests);
  const nonPassingExecutedTests = findNonPassingExecutedTests(tests);
  const skippedTests = findSkippedTests(tests);
  const flakyTests = findFlakyTests(tests);
  const retriedTests = findRetriedTests(tests);
  const failedTests = findFailedTests(tests);
  const untaggedTests = findUntaggedTests(tests);
  const durationBudgetBreaches = findDurationBudgetBreaches(
    tests,
    options.qualityGate?.maximumTestDurationMs,
  );
  const riskHotspots = buildRegressionRiskHotspots(tests, options.slowTestThresholdMs);
  const releaseBlockerSummary = summarizeReleaseBlockers(tests);
  const nonPassingExecutedSummary = summarizeNonPassingExecutedTests(
    nonPassingExecutedTests,
    qualityGate.summary.executed,
  );
  const releaseDecision = buildReleaseDecision(qualityGate);
  const regressionRisk = buildRegressionRiskSummary({
    failed: qualityGate.summary.failed
      + qualityGate.summary.timedOut
      + qualityGate.summary.interrupted,
    flaky: qualityGate.summary.flaky,
    slow: slowTests.length,
    skipped: qualityGate.summary.skipped,
  });
  const stability = summarizeExecutionStability(tests);

  return {
    generatedAt: metadata.generatedAt || new Date().toISOString(),
    runStatus: metadata.runStatus,
    durationMs: metadata.durationMs,
    summary: qualityGate.summary,
    qualityGate,
    qualityGatePolicySummary: summarizeQualityGatePolicy(qualityGate.policy),
    failedQualityGateCheckSummary: summarizeFailedQualityGateChecks(qualityGate.failedChecks),
    releaseDecision,
    releaseDecisionActionSummary: summarizeReleaseDecisionActions(releaseDecision),
    releaseReadinessSummary: summarizeReleaseReadiness(
      qualityGate,
      releaseBlockerSummary,
      nonPassingExecutedSummary,
      regressionRisk,
      stability,
    ),
    releaseBlockers: findReleaseBlockers(tests),
    releaseBlockerSummary,
    stability,
    durationProfile: summarizeDurationProfile(tests),
    durationHealthSummary: summarizeDurationHealth(
      tests,
      slowTests,
      durationBudgetBreaches,
      options.slowTestThresholdMs,
    ),
    regressionRisk,
    riskHotspotSummary: summarizeRiskHotspots(riskHotspots),
    riskHotspots,
    tagCoverageStatusSummary: summarizeTagCoverageStatus(tagCoverage),
    tagCoverage,
    classification: summarizeClassification(tests),
    testAreaStatusSummary: summarizeTestAreaStatus(testAreas),
    testAreas,
    suiteHealthSummary: summarizeSuiteHealthStatus(suiteHealth),
    suiteHealth,
    suitePerformanceSummary: summarizeSuitePerformanceProfile(suitePerformance),
    suitePerformance,
    slowTestSummary: summarizeSlowTests(slowTests, options.slowTestThresholdMs),
    slowTests,
    durationBudgetBreachSummary: summarizeDurationBudgetBreaches(
      tests,
      options.qualityGate?.maximumTestDurationMs,
    ),
    durationBudgetBreaches,
    failedTestSummary: summarizeFailedTests(failedTests),
    failedTests,
    skippedTestSummary: summarizeSkippedTests(skippedTests),
    skippedTests,
    untaggedTestSummary: summarizeUntaggedTests(untaggedTests),
    untaggedTests,
    retriedTestSummary: summarizeRetriedTests(retriedTests),
    retriedTests,
    flakyTestSummary: summarizeFlakyTests(flakyTests),
    flakyTests,
    nonPassingExecutedSummary,
    nonPassingExecutedTests,
    tests,
  };
}

export function renderQaReportMarkdown(report: QaRunReport): string {
  const { summary, qualityGate } = report;
  const lines = [
    '# QA Run Summary',
    '',
    `Generated: ${report.generatedAt}`,
    `Run status: **${report.runStatus}**`,
    `Quality gate: **${qualityGate.status}**`,
    '',
    '## Metrics',
    '',
    '| Total | Executed | Passed | Failed | Flaky | Skipped | Execution rate | Skipped rate | Pass rate | Failure rate | Flaky rate | Duration |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${summary.total} | ${summary.executed} | ${summary.passed} | ${summary.failed + summary.timedOut + summary.interrupted} | ${summary.flaky} | ${summary.skipped} | ${summary.executionRate}% | ${summary.skippedRate}% | ${summary.passRate}% | ${summary.failureRate}% | ${summary.flakyRate}% | ${formatDuration(report.durationMs)} |`,
    '',
    '## Status Breakdown',
    '',
    '| Passed | Failed | Flaky | Timed out | Interrupted | Skipped |',
    '| ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${summary.passed} | ${summary.failed} | ${summary.flaky} | ${summary.timedOut} | ${summary.interrupted} | ${summary.skipped} |`,
    '',
    '## Execution Duration Profile',
    '',
    '| Executed | Total | Minimum | Average | Median | P95 | Maximum |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${report.durationProfile.executed} | ${formatDuration(report.durationProfile.totalDurationMs)} | ${formatDuration(report.durationProfile.minimumDurationMs)} | ${formatDuration(report.durationProfile.averageDurationMs)} | ${formatDuration(report.durationProfile.medianDurationMs)} | ${formatDuration(report.durationProfile.p95DurationMs)} | ${formatDuration(report.durationProfile.maximumDurationMs)} |`,
    '',
    '## Duration Health Summary',
    '',
    '| Executed | Slow threshold | Within threshold | Slow tests | Budget breaches |',
    '| ---: | ---: | ---: | ---: | ---: |',
    `| ${report.durationHealthSummary.executed} | ${formatDuration(report.durationHealthSummary.slowTestThresholdMs)} | ${report.durationHealthSummary.withinSlowThreshold} | ${report.durationHealthSummary.slowTests} | ${report.durationHealthSummary.durationBudgetBreaches} |`,
    '',
    '## Quality Gate Policy Summary',
    '',
    '| Optional checks | Duration checks | Classification checks | Stability checks | Required tags |',
    '| ---: | ---: | ---: | ---: | ---: |',
    `| ${report.qualityGatePolicySummary.configuredOptionalChecks} | ${report.qualityGatePolicySummary.durationChecks} | ${report.qualityGatePolicySummary.classificationChecks} | ${report.qualityGatePolicySummary.stabilityChecks} | ${report.qualityGatePolicySummary.requiredTags} |`,
    '',
    '## Quality Gate Policy',
    '',
    '| Policy | Value |',
    '| --- | --- |',
    `| Minimum pass rate | >= ${qualityGate.policy.minimumPassRate}% |`,
    `| Maximum failures | <= ${qualityGate.policy.maximumFailures} |`,
    `| Maximum flaky tests | <= ${qualityGate.policy.maximumFlakyTests} |`,
    `| Maximum skipped tests | ${qualityGate.policy.maximumSkippedTests === undefined ? 'not configured' : `<= ${qualityGate.policy.maximumSkippedTests}`} |`,
    `| Minimum first-pass rate | ${qualityGate.policy.minimumFirstPassRate === undefined ? 'not configured' : `>= ${qualityGate.policy.minimumFirstPassRate}%`} |`,
    `| Minimum classification rate | ${qualityGate.policy.minimumClassificationRate === undefined ? 'not configured' : `>= ${qualityGate.policy.minimumClassificationRate}%`} |`,
    `| Maximum average duration | ${qualityGate.policy.maximumAverageDurationMs === undefined ? 'not configured' : `<= ${qualityGate.policy.maximumAverageDurationMs}ms`} |`,
    `| Maximum p95 duration | ${qualityGate.policy.maximumP95DurationMs === undefined ? 'not configured' : `<= ${qualityGate.policy.maximumP95DurationMs}ms`} |`,
    `| Maximum test duration | ${qualityGate.policy.maximumTestDurationMs === undefined ? 'not configured' : `<= ${qualityGate.policy.maximumTestDurationMs}ms`} |`,
    `| Required tags | ${formatRequiredTags(qualityGate.policy.requiredTags)} |`,
    '',
    '## Quality Gate',
    '',
    '| Check | Expected | Actual | Result |',
    '| --- | --- | --- | --- |',
    ...qualityGate.checks.map((check) => (
      `| ${escapeTable(check.name)} | ${escapeTable(check.expected)} | ${escapeTable(check.actual)} | ${check.passed ? 'PASS' : 'FAIL'} |`
    )),
    '',
    '## Quality Gate Summary',
    '',
    '| Total checks | Passed | Failed | Pass rate | Failure rate |',
    '| ---: | ---: | ---: | ---: | ---: |',
    `| ${qualityGate.checkSummary.total} | ${qualityGate.checkSummary.passed} | ${qualityGate.checkSummary.failed} | ${qualityGate.checkSummary.passRate}% | ${qualityGate.checkSummary.failureRate}% |`,
  ];

  if (qualityGate.failedChecks.length) {
    lines.push(
      '',
      '## Blocked Check Summary',
      '',
      '| Total | Result checks | Stability checks | Coverage checks | Duration checks |',
      '| ---: | ---: | ---: | ---: | ---: |',
      `| ${report.failedQualityGateCheckSummary.total} | ${report.failedQualityGateCheckSummary.resultChecks} | ${report.failedQualityGateCheckSummary.stabilityChecks} | ${report.failedQualityGateCheckSummary.coverageChecks} | ${report.failedQualityGateCheckSummary.durationChecks} |`,
      '',
      '## Blocked Checks',
      '',
      '| Check | Expected | Actual |',
      '| --- | --- | --- |',
      ...qualityGate.failedChecks.map((check) => (
        `| ${escapeTable(check.name)} | ${escapeTable(check.expected)} | ${escapeTable(check.actual)} |`
      )),
    );
  }

  lines.push(
    '',
    '## Release Decision',
    '',
    `Status: **${report.releaseDecision.status}**`,
    '',
    report.releaseDecision.summary,
    '',
    '### Release Readiness Summary',
    '',
    '| Status | Quality gate checks | Quality gate passes | Quality gate failures | Quality gate pass rate | Quality gate failure rate | Total tests | Executed tests | Execution rate | First-pass passed | First-pass rate | Retried tests | Retry rate | Recovered after retry | Recovery rate | Unrecovered retries | Unrecovered retry rate | Retry pressure rate | Passed tests | Test pass rate | Failed tests | Test failure rate | Timed out tests | Timed out rate | Interrupted tests | Interrupted rate | Flaky tests | Flaky rate | Skipped tests | Skipped rate | Release blockers | Release blocker rate | Non-passing executed | Non-passing executed rate | Risk level | Risk score |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |',
    `| ${report.releaseReadinessSummary.status} | ${report.releaseReadinessSummary.qualityGateChecks} | ${report.releaseReadinessSummary.qualityGatePasses} | ${report.releaseReadinessSummary.qualityGateFailures} | ${report.releaseReadinessSummary.qualityGatePassRate}% | ${report.releaseReadinessSummary.qualityGateFailureRate}% | ${report.releaseReadinessSummary.totalTests} | ${report.releaseReadinessSummary.executedTests} | ${report.releaseReadinessSummary.executionRate}% | ${report.releaseReadinessSummary.firstPassPassed} | ${report.releaseReadinessSummary.firstPassRate}% | ${report.releaseReadinessSummary.retriedTests} | ${report.releaseReadinessSummary.retryRate}% | ${report.releaseReadinessSummary.recoveredAfterRetry} | ${report.releaseReadinessSummary.recoveredAfterRetryRate}% | ${report.releaseReadinessSummary.unrecoveredRetries} | ${report.releaseReadinessSummary.unrecoveredRetryRate}% | ${report.releaseReadinessSummary.retryPressureRate}% | ${report.releaseReadinessSummary.passedTests} | ${report.releaseReadinessSummary.passRate}% | ${report.releaseReadinessSummary.failedTests} | ${report.releaseReadinessSummary.failureRate}% | ${report.releaseReadinessSummary.timedOutTests} | ${report.releaseReadinessSummary.timedOutRate}% | ${report.releaseReadinessSummary.interruptedTests} | ${report.releaseReadinessSummary.interruptedRate}% | ${report.releaseReadinessSummary.flakyTests} | ${report.releaseReadinessSummary.flakyRate}% | ${report.releaseReadinessSummary.skippedTests} | ${report.releaseReadinessSummary.skippedRate}% | ${report.releaseReadinessSummary.releaseBlockers} | ${report.releaseReadinessSummary.releaseBlockerRate}% | ${report.releaseReadinessSummary.nonPassingExecuted} | ${report.releaseReadinessSummary.nonPassingExecutedRate}% | ${report.releaseReadinessSummary.riskLevel} | ${report.releaseReadinessSummary.riskScore} |`,
    '',
    '### Release Decision Action Summary',
    '',
    '| Total actions | Review actions | Fix actions |',
    '| ---: | ---: | ---: |',
    `| ${report.releaseDecisionActionSummary.total} | ${report.releaseDecisionActionSummary.review} | ${report.releaseDecisionActionSummary.fix} |`,
    '',
    ...report.releaseDecision.actionItems.map((item) => `- ${item}`),
    '',
    '## Execution Stability',
    '',
    '| Executed | First-pass passed | Retried tests | Recovered after retry | Recovery rate | Unrecovered retries | Unrecovered retry rate | Retry attempts | Retry pressure rate | Average attempts | Retry rate | First-pass rate |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${report.stability.executed} | ${report.stability.firstPassPassed} | ${report.stability.retriedTests} | ${report.stability.recoveredAfterRetry} | ${report.stability.recoveredAfterRetryRate}% | ${report.stability.unrecoveredRetries} | ${report.stability.unrecoveredRetryRate}% | ${report.stability.retryAttempts} | ${report.stability.retryPressureRate}% | ${report.stability.averageAttempts} | ${report.stability.retryRate}% | ${report.stability.firstPassRate}% |`,
    '',
    '## Regression Risk',
    '',
    `Risk: **${report.regressionRisk.risk}** (${report.regressionRisk.score} points)`,
    '',
    report.regressionRisk.recommendation,
  );

  if (report.riskHotspots.length) {
    lines.push(
      '',
      '### Risk Hotspot Summary',
      '',
      '| Total | Low | Medium | High |',
      '| ---: | ---: | ---: | ---: |',
      `| ${report.riskHotspotSummary.total} | ${report.riskHotspotSummary.low} | ${report.riskHotspotSummary.medium} | ${report.riskHotspotSummary.high} |`,
      '',
      '### Risk Hotspots',
      '',
      '| Suite | Risk | Score | Failed | Flaky | Slow | Skipped |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
      ...report.riskHotspots.map((hotspot) => (
        `| ${escapeTable(hotspot.suite)} | ${hotspot.risk} | ${hotspot.score} | ${hotspot.signals.failed} | ${hotspot.signals.flaky} | ${hotspot.signals.slow} | ${hotspot.signals.skipped} |`
      )),
    );
  }

  if (report.tagCoverage.length) {
    lines.push(
      '',
      '## Tag Coverage Status Summary',
      '',
      '| Tag rows | Attention tags | Attention rate | Failing tags | Flaky tags | Skipped tags |',
      '| ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.tagCoverageStatusSummary.total} | ${report.tagCoverageStatusSummary.attention} | ${report.tagCoverageStatusSummary.attentionRate}% | ${report.tagCoverageStatusSummary.failing} | ${report.tagCoverageStatusSummary.flaky} | ${report.tagCoverageStatusSummary.skipped} |`,
      '',
      '## Tag Coverage',
      '',
      '| Tag | Total | Executed | Passed | Failed | Flaky | Skipped | Pass rate | Duration |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...report.tagCoverage.map((tag) => (
        `| ${escapeTable(tag.tag)} | ${tag.total} | ${tag.executed} | ${tag.passed} | ${tag.failures} | ${tag.flaky} | ${tag.skipped} | ${tag.passRate}% | ${formatDuration(tag.durationMs)} |`
      )),
    );
  }

  lines.push(
    '',
    '## Test Classification',
    '',
    '| Total | Tagged | Untagged | Skipped | Live-tagged | Classification rate | Untagged rate |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${report.classification.total} | ${report.classification.tagged} | ${report.classification.untagged} | ${report.classification.skipped} | ${report.classification.liveTagged} | ${report.classification.classificationRate}% | ${report.classification.untaggedRate}% |`,
  );

  if (report.untaggedTests.length) {
    lines.push(
      '',
      '## Untagged Test Summary',
      '',
      '| Total | Executed | Skipped | Non-passing | Non-passing rate |',
      '| ---: | ---: | ---: | ---: | ---: |',
      `| ${report.untaggedTestSummary.total} | ${report.untaggedTestSummary.executed} | ${report.untaggedTestSummary.skipped} | ${report.untaggedTestSummary.nonPassing} | ${report.untaggedTestSummary.nonPassingRate}% |`,
      '',
      '## Untagged Tests',
      '',
      '| Test | Suite | Status |',
      '| --- | --- | --- |',
      ...report.untaggedTests.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.status} |`
      )),
    );
  }

  if (report.testAreas.length) {
    lines.push(
      '',
      '## Test Area Status Summary',
      '',
      '| Total areas | Healthy | Attention | Attention rate |',
      '| ---: | ---: | ---: | ---: |',
      `| ${report.testAreaStatusSummary.total} | ${report.testAreaStatusSummary.healthy} | ${report.testAreaStatusSummary.attention} | ${report.testAreaStatusSummary.attentionRate}% |`,
      '',
      '## Test Area Summary',
      '',
      '| Area | Status | Total | Executed | Passed | Failed | Flaky | Skipped | Pass rate | Duration |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...report.testAreas.map((area) => (
        `| ${escapeTable(area.area)} | ${area.status} | ${area.total} | ${area.executed} | ${area.passed} | ${area.failures} | ${area.flaky} | ${area.skipped} | ${area.passRate}% | ${formatDuration(area.durationMs)} |`
      )),
    );
  }

  if (report.suiteHealth.length) {
    lines.push(
      '',
      '## Suite Health Summary',
      '',
      '| Total suites | Healthy | Attention | Attention rate |',
      '| ---: | ---: | ---: | ---: |',
      `| ${report.suiteHealthSummary.total} | ${report.suiteHealthSummary.healthy} | ${report.suiteHealthSummary.attention} | ${report.suiteHealthSummary.attentionRate}% |`,
      '',
      '## Suite Health',
      '',
      '| Suite | Status | Total | Executed | Passed | Failed | Flaky | Skipped | Pass rate |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...report.suiteHealth.map((suite) => (
        `| ${escapeTable(suite.suite)} | ${suite.status} | ${suite.total} | ${suite.executed} | ${suite.passed} | ${suite.failures} | ${suite.flaky} | ${suite.skipped} | ${suite.passRate}% |`
      )),
    );
  }

  if (report.suitePerformance.length) {
    lines.push(
      '',
      '## Suite Performance Summary',
      '',
      '| Total suites | Suites with slow tests | Total duration | Maximum test duration |',
      '| ---: | ---: | ---: | ---: |',
      `| ${report.suitePerformanceSummary.total} | ${report.suitePerformanceSummary.slowSuites} | ${formatDuration(report.suitePerformanceSummary.totalDurationMs)} | ${formatDuration(report.suitePerformanceSummary.maximumDurationMs)} |`,
      '',
      '## Suite Performance',
      '',
      '| Suite | Tests | Executed | Slow | Total duration | Average | Maximum |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...report.suitePerformance.map((suite) => (
        `| ${escapeTable(suite.suite)} | ${suite.total} | ${suite.executed} | ${suite.slowTests} | ${formatDuration(suite.totalDurationMs)} | ${formatDuration(suite.averageDurationMs)} | ${formatDuration(suite.maximumDurationMs)} |`
      )),
    );
  }

  if (report.durationBudgetBreaches.length) {
    lines.push(
      '',
      '## Duration Budget Breach Summary',
      '',
      '| Executed | Within budget | Within budget rate | Total budget | Budget utilization | Breaches | Breach rate | Threshold | Minimum duration | Average duration | Maximum duration | Breach duration | Executed duration | Breach duration rate | Minimum over budget | Minimum over budget rate | Average over budget | Average over budget rate | Maximum over budget | Maximum over budget rate | Total over budget | Over-budget duration rate |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.durationBudgetBreachSummary.executed} | ${report.durationBudgetBreachSummary.withinBudget} | ${report.durationBudgetBreachSummary.withinBudgetRate}% | ${formatDuration(report.durationBudgetBreachSummary.totalBudgetMs)} | ${report.durationBudgetBreachSummary.budgetUtilizationRate}% | ${report.durationBudgetBreachSummary.total} | ${report.durationBudgetBreachSummary.breachRate}% | ${formatDuration(report.durationBudgetBreachSummary.thresholdMs || 0)} | ${formatDuration(report.durationBudgetBreachSummary.minimumDurationMs)} | ${formatDuration(report.durationBudgetBreachSummary.averageDurationMs)} | ${formatDuration(report.durationBudgetBreachSummary.maximumDurationMs)} | ${formatDuration(report.durationBudgetBreachSummary.totalDurationMs)} | ${formatDuration(report.durationBudgetBreachSummary.executedDurationMs)} | ${report.durationBudgetBreachSummary.breachDurationRate}% | ${formatDuration(report.durationBudgetBreachSummary.minimumOverBudgetMs)} | ${report.durationBudgetBreachSummary.minimumOverBudgetRate}% | ${formatDuration(report.durationBudgetBreachSummary.averageOverBudgetMs)} | ${report.durationBudgetBreachSummary.averageOverBudgetRate}% | ${formatDuration(report.durationBudgetBreachSummary.maximumOverBudgetMs)} | ${report.durationBudgetBreachSummary.maximumOverBudgetRate}% | ${formatDuration(report.durationBudgetBreachSummary.totalOverBudgetMs)} | ${report.durationBudgetBreachSummary.overBudgetDurationRate}% |`,
      '',
      '## Duration Budget Breaches',
      '',
      '| Test | Suite | Status | Duration | Budget | Budget utilization | Over budget | Over budget rate |',
      '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |',
      ...report.durationBudgetBreaches.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.status} | ${formatDuration(test.durationMs)} | ${formatDuration(test.budgetMs)} | ${test.budgetUtilizationRate}% | ${formatDuration(test.overBudgetMs)} | ${test.overBudgetRate}% |`
      )),
    );
  }

  if (report.releaseBlockers.length) {
    lines.push(
      '',
      '## Release Blocker Summary',
      '',
      '| Total | Failed | Timed out | Interrupted | Flaky | Blocker rate | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.releaseBlockerSummary.total} | ${report.releaseBlockerSummary.failed} | ${report.releaseBlockerSummary.timedOut} | ${report.releaseBlockerSummary.interrupted} | ${report.releaseBlockerSummary.flaky} | ${report.releaseBlockerSummary.blockerRate}% | ${formatDuration(report.releaseBlockerSummary.minimumDurationMs)} | ${formatDuration(report.releaseBlockerSummary.averageDurationMs)} | ${formatDuration(report.releaseBlockerSummary.maximumDurationMs)} | ${formatDuration(report.releaseBlockerSummary.totalDurationMs)} |`,
    );

    lines.push(
      '',
      '## Release Blockers',
      '',
      '| Test | Suite | Status | Attempts | Tags |',
      '| --- | --- | --- | ---: | --- |',
      ...report.releaseBlockers.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.status} | ${test.attempts} | ${formatTags(test.tags)} |`
      )),
    );
  }

  if (report.nonPassingExecutedTests.length) {
    lines.push(
      '',
      '## Non-Passing Executed Summary',
      '',
      '| Total | Failed | Timed out | Interrupted | Flaky | Non-passing rate | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.nonPassingExecutedSummary.total} | ${report.nonPassingExecutedSummary.failed} | ${report.nonPassingExecutedSummary.timedOut} | ${report.nonPassingExecutedSummary.interrupted} | ${report.nonPassingExecutedSummary.flaky} | ${report.nonPassingExecutedSummary.nonPassingRate}% | ${formatDuration(report.nonPassingExecutedSummary.minimumDurationMs)} | ${formatDuration(report.nonPassingExecutedSummary.averageDurationMs)} | ${formatDuration(report.nonPassingExecutedSummary.maximumDurationMs)} | ${formatDuration(report.nonPassingExecutedSummary.totalDurationMs)} |`,
      '',
      '## Non-Passing Executed Tests',
      '',
      '| Test | Suite | Status | Attempts | Duration | Tags |',
      '| --- | --- | --- | ---: | ---: | --- |',
      ...report.nonPassingExecutedTests.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.status} | ${test.attempts} | ${formatDuration(test.durationMs)} | ${formatTags(test.tags)} |`
      )),
    );
  }

  if (report.retriedTests.length) {
    lines.push(
      '',
      '## Retried Test Summary',
      '',
      '| Total | Recovered after retry | Recovery rate | Unrecovered retries | Unrecovered retry rate | Maximum attempts | Retry attempts | Average retry attempts | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.retriedTestSummary.total} | ${report.retriedTestSummary.recoveredAfterRetry} | ${report.retriedTestSummary.recoveredAfterRetryRate}% | ${report.retriedTestSummary.unrecoveredRetries} | ${report.retriedTestSummary.unrecoveredRetryRate}% | ${report.retriedTestSummary.maximumAttempts} | ${report.retriedTestSummary.retryAttempts} | ${report.retriedTestSummary.averageRetryAttempts} | ${formatDuration(report.retriedTestSummary.minimumDurationMs)} | ${formatDuration(report.retriedTestSummary.averageDurationMs)} | ${formatDuration(report.retriedTestSummary.maximumDurationMs)} | ${formatDuration(report.retriedTestSummary.totalDurationMs)} |`,
      '',
      '## Retried Tests',
      '',
      '| Test | Suite | Attempts | Final status | Duration |',
      '| --- | --- | ---: | --- | ---: |',
      ...report.retriedTests.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.attempts} | ${test.status} | ${formatDuration(test.durationMs)} |`
      )),
    );
  }

  if (report.flakyTests.length) {
    lines.push(
      '',
      '## Flaky Test Summary',
      '',
      '| Total | Maximum attempts | Retry attempts | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.flakyTestSummary.total} | ${report.flakyTestSummary.maximumAttempts} | ${report.flakyTestSummary.retryAttempts} | ${formatDuration(report.flakyTestSummary.minimumDurationMs)} | ${formatDuration(report.flakyTestSummary.averageDurationMs)} | ${formatDuration(report.flakyTestSummary.maximumDurationMs)} | ${formatDuration(report.flakyTestSummary.totalDurationMs)} |`,
      '',
      '## Flaky Tests',
      '',
      '| Test | Suite | Attempts | Duration | Tags |',
      '| --- | --- | ---: | ---: | --- |',
      ...report.flakyTests.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${test.attempts} | ${formatDuration(test.durationMs)} | ${formatTags(test.tags)} |`
      )),
    );
  }

  if (report.skippedTests.length) {
    lines.push(
      '',
      '## Skipped Test Summary',
      '',
      '| Total | Tagged | Untagged | Live-tagged | Live-tagged rate |',
      '| ---: | ---: | ---: | ---: | ---: |',
      `| ${report.skippedTestSummary.total} | ${report.skippedTestSummary.tagged} | ${report.skippedTestSummary.untagged} | ${report.skippedTestSummary.liveTagged} | ${report.skippedTestSummary.liveTaggedRate}% |`,
      '',
      '## Skipped Tests',
      '',
      '| Test | Suite | Tags |',
      '| --- | --- | --- |',
      ...report.skippedTests.map((test) => (
        `| ${escapeTable(test.title)} | ${escapeTable(test.suite)} | ${formatTags(test.tags)} |`
      )),
    );
  }

  if (report.failedTests.length) {
    lines.push(
      '',
      '## Failure Summary',
      '',
      '| Total | Failed | Timed out | Interrupted | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.failedTestSummary.total} | ${report.failedTestSummary.failed} | ${report.failedTestSummary.timedOut} | ${report.failedTestSummary.interrupted} | ${formatDuration(report.failedTestSummary.minimumDurationMs)} | ${formatDuration(report.failedTestSummary.averageDurationMs)} | ${formatDuration(report.failedTestSummary.maximumDurationMs)} | ${formatDuration(report.failedTestSummary.totalDurationMs)} |`,
      '',
      '## Failures',
      '',
      ...report.failedTests.map((test) => (
        `- **${singleLine(test.title)}** (${singleLine(test.suite)}, ${test.status}): ${firstLine(test.error)}`
      )),
    );
  }

  if (report.slowTests.length) {
    lines.push(
      '',
      '## Slow Test Summary',
      '',
      '| Slow tests | Threshold | Minimum duration | Average duration | Maximum duration | Total duration |',
      '| ---: | ---: | ---: | ---: | ---: | ---: |',
      `| ${report.slowTestSummary.total} | ${formatDuration(report.slowTestSummary.thresholdMs)} | ${formatDuration(report.slowTestSummary.minimumDurationMs)} | ${formatDuration(report.slowTestSummary.averageDurationMs)} | ${formatDuration(report.slowTestSummary.maximumDurationMs)} | ${formatDuration(report.slowTestSummary.totalDurationMs)} |`,
      '',
      '## Slow Tests',
      '',
      ...report.slowTests.map((test) => (
        `- ${singleLine(test.title)} (${singleLine(test.suite)}): ${formatDuration(test.durationMs)}`
      )),
    );
  }

  lines.push('');
  return lines.join('\n');
}

function formatDuration(durationMs: number): string {
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`;
  }

  return `${(durationMs / 1000).toFixed(2)}s`;
}

function escapeTable(value: string): string {
  return singleLine(value).replace(/\|/g, '\\|');
}

function singleLine(value: string): string {
  return value.replace(/\r\n|[\r\n]/g, ' ');
}

function firstLine(value: string): string {
  return value.split(/\r\n|[\r\n]/, 1)[0];
}

function formatRequiredTags(tags?: string[]): string {
  return tags?.length ? formatTags(tags.map((tag) => tag.replace(/^@/, ''))) : 'not configured';
}

function formatTags(tags: string[]): string {
  return tags.length ? tags.map(escapeTable).join(', ') : 'untagged';
}
