import {
  computeDcfSensitivityGrid,
  type DcfParams,
  type DcfSensitivityGrid,
} from '../equities/dcf-growth';

interface WorkerRequest {
  requestId: number;
  params: DcfParams;
  gridSize?: number;
}

interface WorkerResponse {
  requestId: number;
  grid: DcfSensitivityGrid;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, params, gridSize } = event.data;
  const grid = computeDcfSensitivityGrid(params, { gridSize: gridSize ?? 28 });
  const response: WorkerResponse = { requestId, grid };
  ctx.postMessage(response);
};
