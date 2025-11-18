import { ApiWrapper } from "./apiWrapper";
import { LoginResult, Meta, LevelInfo, GameDefinition, EnterGameResult, EnterPhaseResultEx, EnterPhaseResult, PhaseDefinition, IStimuli, StimuliAndSolution, ResponseResultExtended, IResponseAnalysisResult2, IMeta } from "./nswagclient";

export type FakeApiResponses = {
	availableActivities?: GameDefinition[],
	enterPhase?: EnterPhaseResultEx,
	nextStimuliAndSolution?: StimuliAndSolution,
	registerResponse?: ResponseResultExtended,
	partialMeta?: Meta
}

export class ApiWrapperFake extends ApiWrapper {
	constructor(private config?: FakeApiResponses) {
		super("htttp://");
	}
	async login(username: string) {
		const result = new LoginResult();
		result.sessionId = "123";
		return result;
	}
	private createPromise<T>(result: T) { return new Promise<T>((res, rej) => res(result)); }
	private createMeta() {
		return this.config?.partialMeta ||
			<Meta><unknown>({
				level: new LevelInfo({ current: 0, top: 0 }),
				endCriteria: { "end": { value: 0, percentage: 0 }, "fail": { value: 0, percentage: 0 }, "target": { value: 0, percentage: 0 } } // ProgressInfo({ endPercentage: 0, failPercentage: 0, targetPercentage: 0 })
			});
	}

	async getAvailableActivities() { return this.createPromise(this.config?.availableActivities || [new GameDefinition({
		id: "test",
		phases: [new PhaseDefinition({ type: "test"})]})]); }
	async enterGame(gameId: string) { return this.createPromise(new EnterGameResult({ hasConfigurables: false })); }
	async enterPhase(config?: object) {
		return this.createPromise(
			this.config?.enterPhase ||
			new EnterPhaseResultEx({
				enterPhaseResult: new EnterPhaseResult({
					gameRuns: [],
					phaseDefinition: new PhaseDefinition({ type: "" })
				}),
				meta: this.createMeta()
			}));
	}
	async getConfigurables() { return this.createPromise(undefined); };
	async nextStimuli() { return this.createPromise(new IStimuli({})); }
	async nextStimuliAndSolution() { return this.createPromise(this.config?.nextStimuliAndSolution || new StimuliAndSolution({ stimuli: new IStimuli(), solution: undefined })); }
	async registerResponse(response: any) {
		return this.createPromise(this.config?.registerResponse || new ResponseResultExtended({
			analysis: new IResponseAnalysisResult2({}),
			meta: this.createMeta()
		}));
	}
}
