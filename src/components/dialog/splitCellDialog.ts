import { Dialog, type IDialogData } from './Dialog'

export interface ISplitCellDialogResult {
  rowCount: number
  colCount: number
}

export interface ISplitCellDialogOptions {
  defaultRowCount: number
  defaultColCount: number
  onConfirm: (result: ISplitCellDialogResult) => void
}

/** 拆分单元格弹窗：默认行列数取当前单元格的跨行/跨列数 */
export function openSplitCellDialog(options: ISplitCellDialogOptions): void {
  const data: IDialogData[] = [
    {
      type: 'number',
      label: '拆成几行',
      name: 'rowCount',
      width: 120,
      value: String(Math.max(1, options.defaultRowCount)),
      placeholder: '1 ~ 20'
    },
    {
      type: 'number',
      label: '拆成几列',
      name: 'colCount',
      width: 120,
      value: String(Math.max(1, options.defaultColCount)),
      placeholder: '1 ~ 20'
    }
  ]
  new Dialog({
    title: '拆分单元格',
    data,
    width: 360,
    onConfirm: payload => {
      const get = (name: string) =>
        Number(payload.find(item => item.name === name)?.value)
      const rowCount = get('rowCount')
      const colCount = get('colCount')
      if (
        !Number.isFinite(rowCount) ||
        !Number.isFinite(colCount) ||
        rowCount < 1 ||
        colCount < 1 ||
        rowCount > 20 ||
        colCount > 20
      ) {
        return
      }
      options.onConfirm({ rowCount, colCount })
    }
  })
}
