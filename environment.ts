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

export class Model<S> {
  public discountRate = 1.0;

  constructor(public environment: Environment<S>) {}

  predict(depth: number, topN?: number): Prediction[] {
    if (this.environment.isTerminal()) return [];

    const actions = this.environment.getPossibleActions();

    if (topN === undefined) topN = actions.length;

    if (depth === 0) {
      return actions
        .map(action => ({ action, reward: this.environment.getReward(action) }))
        .sort((a, b) => b.reward - a.reward)
        .slice(0, topN);
    }

    const predictions: Prediction[] = actions.map(action => {
      const immediateReward = this.environment.getReward(action);
      const nextEnv = this.environment.next(action);
      const subModel = new Model(nextEnv);
      const futureReward = subModel.predict(depth - 1, topN).reduce((sum, p) => sum + p.reward, 0) / topN; // 다음 스텝 평균 반영
      const reward = (immediateReward + futureReward * this.discountRate) / (1 + this.discountRate); // 현재 보상과 미래 보상의 가중 평균
      return { action, reward };
    });

    return predictions.sort((a, b) => b.reward - a.reward).slice(0, topN);
  }

  perform(action: Action): void {
    this.environment = this.environment.next(action);
  }
}
