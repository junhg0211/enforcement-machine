export interface Modify {
  variable: string;
  value: any;
}
export type Action = Modify[];

export interface Variable {
  name: string;
  values: any[];
}

export interface GameDef<S> {
  variables: Variable[];
  perform: (state: S, action: Action) => S;
  reward: (state: S, action: Action) => number;
  isTerminal?: (state: S) => boolean;
}

export class Environment<S> {
  constructor(
    public readonly def: GameDef<S>,
    public readonly state: S
  ) {}

  next(action: Action): Environment<S> {
    return new Environment(this.def, this.def.perform(this.state, action));
  }

  getReward(action: Action): number {
    return this.def.reward(this.state, action);
  }

  isTerminal(): boolean {
    return this.def.isTerminal?.(this.state) ?? false;
  }

  getPossibleActions(index = 0): Action[] {
    const { variables } = this.def;
    if (index >= variables.length) return [[]];
    const variable = variables[index]!;
    return variable.values.flatMap(value =>
      this.getPossibleActions(index + 1).map(sub => [{ variable: variable.name, value }, ...sub])
    );
  }
}

export type Prediction = {
  action: Action;
  reward: number;
};

export let runs = 0;

export function resetRuns() {
  runs = 0;
}

export class Model<S> {
  public discountRate = 0.9;
  public futureRewardMultiplier = 1.0; // 1.0 for cooperative/MDP, -1.0 for zero-sum
  private static cache = new Map<string, Prediction[]>();

  constructor(public environment: Environment<S>) {}

  predict(depth: number, topN?: number): Prediction[] {
    runs++;

    if (this.environment.isTerminal()) return [];

    const stateKey = JSON.stringify({
      state: this.environment.state,
      depth,
      topN,
      multiplier: this.futureRewardMultiplier
    });

    if (Model.cache.has(stateKey)) {
      return Model.cache.get(stateKey)!;
    }

    const actions = this.environment.getPossibleActions();

    if (topN === undefined) topN = actions.length;

    let result: Prediction[];

    if (depth === 0) {
      result = actions
        .map(action => ({ action, reward: this.environment.getReward(action) }))
        .sort((a, b) => b.reward - a.reward)
        .slice(0, topN);
    } else {
      result = actions.map(action => {
        const immediateReward = this.environment.getReward(action);
        const nextEnv = this.environment.next(action);
        const subModel = new Model(nextEnv);
        subModel.futureRewardMultiplier = this.futureRewardMultiplier;
        
        const subPredictions = subModel.predict(depth - 1, topN);
        const futureReward = subPredictions.length > 0 
          ? Math.max(...subPredictions.map(p => p.reward)) * this.futureRewardMultiplier
          : 0;
        
        const reward = (immediateReward + futureReward * this.discountRate) / (1 + this.discountRate);
        return { action, reward };
      });

      result = result.sort((a, b) => b.reward - a.reward).slice(0, topN);
    }

    Model.cache.set(stateKey, result);
    return result;
  }

  perform(action: Action): void {
    this.environment = this.environment.next(action);
  }

  static clearCache() {
    this.cache.clear();
  }
}
