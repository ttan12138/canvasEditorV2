import type {
  IDefaultPlaceholderKeyGroup,
  IDefaultPlaceholderKeyItem
} from '../../interface/Editor'

const p = (
  value: string,
  description: string
): IDefaultPlaceholderKeyItem => ({ value, description })

/** 控件/条件配置弹窗快捷选择的默认占位符清单 */
export const defaultPlaceholderKeyGroups: IDefaultPlaceholderKeyGroup[] = [
  {
    category: 'A. 患者基本信息',
    items: [
      p('_PATNAME_', '姓名'),
      p('_PATCODE_', '病人号'),
      p('_PATSEX_', '性别'),
      p('_PATAGE_', '年龄'),
      p('_PATBIRTH_', '出生日期'),
      p('_PATDIVISION_', '科室病区'),
      p('_IDCARD_', '身份证'),
      p('_CHECKPART_', '检查部位'),
      p('_EXAMMETHOD_', '检查方法'),
      p('_EXAMITEM_', '检查项目'),
      p('_EXAMCODE_', '检查号'),
      p('_ACCNUM_', '登记号'),
      p('_OUTPATNO_', '门诊号'),
      p('_INPATNO_', '住院号'),
      p('_OUTPATIENTNO_', '门诊号'),
      p('_EIPPATCODE_', 'EIP编码'),
      p('_CLINICALDIAG_', '临床诊断'),
      p('_REFERINGDEPART_', '申请科室'),
      p('_SICKBEDNO_', '床号'),
      p('_ZHUBANJISHI_', '主治医师'),
      p('_CHECKDATE_', '检查日期'),
      p('_STUDYFLOWTID_', '检查流水TID'),
      p('_STUDYUID_', 'UID'),
      p('_REPORTSERIESNAME_', '项目名'),
      p('_MRSERIES_', '序列名')
    ]
  },
  {
    category: 'B. 报告正文/诊断',
    items: [
      p('_BEHAVIOR_', '表现所见 / 可编辑行为字段（editKeys 白名单）'),
      p('_DIAGRESULT_', '印象诊断'),
      p('_CODEDBEHAVIOR_', '结构化表现'),
      p('_CODEDDIAGRESULT_', '结构化诊断'),
      p('_EXAMDES_', '检查描述'),
      p('_ADVICE_', '建议'),
      p('_DISEASE_', '疾病'),
      p('_OBTAINFINDINGS_', '取材所见'),
      p('_FSRESULTS_', '冰冻结果')
    ]
  },
  {
    category: 'C. 医生/审核/签名',
    items: [
      p('_REPORTDOCTOR_', '报告医生 / 报告医生姓名'),
      p('_VERIFYDOCTOR_', '审核医生 / 审核医生姓名'),
      p('_REPORTDOCTORSIG_', '报告医生签名 / 报告医生电子签章'),
      p('_VERIFYDOCTORSIG_', '审核医生签名（图）/ 审核医生电子签章'),
      p('_VERIFY_DOCTOR_PASSED1_', '一审医生'),
      p('_VERIFY_DOCTORSIG_PASSED1_', '一审签名'),
      p('_VERIFY_DATETIME_PASSED1_', '一审日期'),
      p('_VERIFY_DOCTOR_PASSED2_', '二审医生'),
      p('_VERIFY_DOCTORSIG_PASSED2_', '二审签名'),
      p('_VERIFY_DATETIME_PASSED2_', '二审日期'),
      p('_REPORTDATE_', '报告时间 / 报告日期'),
      p('_VERIFYDATE_', '审核时间 / 审核日期')
    ]
  },
  {
    category: 'D. 标签/质控',
    items: [
      p('_REPORTTYPE_', '报告类型'),
      p('_REPORTQUALITY_', '报告质量'),
      p('_IMAGEQUALITY_', '图像质量'),
      p('_ISTEACHING_', '教学'),
      p('_ISTRACING_', '追踪'),
      p('_ISCRITICAL_', '危急值'),
      p('_ISINFECTIOUS_', '传染病'),
      p('_ISVERIFIEDPASSED_', '已修改'),
      p('_ISTEMPORARY_', '临时报告'),
      p('_USEAI_', 'AI辅助'),
      p('_CRITICAL_', '危急值'),
      p('_CRITICALVALMARK_', '▲标记'),
      p('_CRITICALVALMARK__CHECKITEM_', '危急值 + 检查项'),
      p('_CHECKITEM_', '检查项'),
      p('_REPORTBODYPART_', '报告检查部位（多选）')
    ]
  },
  {
    category: 'E. 备注/评论',
    items: [
      p('_REPORTNOTES_', '报告备注'),
      p('_BDSL_', '备注'),
      p('_BDSLNOTES_', '备注说明'),
      p('_BEHAVIORCOMMENTS_', '表现评论'),
      p('_DIAGRESULTCOMMENTS_', '诊断评论'),
      p('_CRITICALCOMMENTS_', '危急值评论'),
      p('_IMGCOMMENTS_', '图像评论'),
      p('_REPORTCOMMENTS_', '报告评论'),
      p('_IMAGEQUALITYNOTES_', '图像质量备注'),
      p('_REPORTQUALITYNOTES_', '报告质量备注'),
      p('_ISCRITICALNOTES_', '危急值备注')
    ]
  },
  {
    category: 'F. 病理 PIS 细胞学',
    items: [
      p('_CERVIX_', '宫颈'),
      p('_BREAST_', '乳腺'),
      p('_PIS_SPEC_ADEQ_', '标本满意度'),
      p('_PIS_ADEQ_REASON_', '满意度原因'),
      p('_PIS_CELL_QTY_', '细胞量'),
      p('_PIS_INFLAM_REACT_', '炎症反应'),
      p('_CELL_ITEM_LZ_', '细胞项目LZ'),
      p('_CELL_ITEM_JG_', '细胞项目JG'),
      p('_CELL_ITEM_HS_', '细胞项目HS'),
      p('_MICRO_ITEM_DC_', '微生物DC'),
      p('_MICRO_ITEM_MJ_', '微生物MJ'),
      p('_MICRO_ITEM_NZJ_', '微生物NZJ'),
      p('_MICRO_ITEM_QGJ_', '微生物QGJ'),
      p('_MICRO_ITEM_FXJ_', '微生物FXJ'),
      p('_MICRO_ITEM_HPV_', 'HPV'),
      p('_MICRO_ITEM_PZ_', '微生物PZ'),
      p('_MICRO_ITEM_LSRTZBD_', '微生物LSRTZBD')
    ]
  },
  {
    category: 'G. 图像/二维码/Logo',
    items: [
      p('_IMAGE_', '图片'),
      p('_SCHEMATICIMAGE_', '示意图'),
      p('_KEYIMAGE_', '关键图像插入位，支持 count 横排、align；空选时 replaceText 清空'),
      p('_REPORTIMAGE_', '报告图像'),
      p('_QRCODE_', '条码/二维码图片，数据源为内存变量 _IMAGEQR_'),
      p('_BARCODE_', '条码'),
      p('_IMAGEQR_', '内存图片变量'),
      p('_EFILMQR_', '电子胶片二维码'),
      p('_EFILMURL_', '电子胶片地址'),
      p('_HOSPITALNAME_', '医院名称'),
      p('_HOSPITALLOGO_', '医院Logo')
    ]
  },
  {
    category: 'H. 电子签名',
    items: [
      p('_ESIGTSBEHAVIOR_', '电子签名-表现时间戳'),
      p('_ESIGTSDIAGRESULT_', '电子签名-诊断时间戳'),
      p('_ESIGBEHAVIOR_', '电子签名-表现'),
      p('_ESIGDIAGRESULT_', '电子签名-诊断'),
      p('_ESIGCERTID_', '电子签名证书ID')
    ]
  },
  {
    category: 'I. 审核理由（HTML 标签形式 _XXX_...</_XXX_>）',
    items: [
      p('_REVIEWREASON_', '审核不通过'),
      p('_TIMEOUTREASON_', '超时'),
      p('_RECALLREASON_', '召回')
    ]
  }
]

export function flattenDefaultPlaceholderKeyGroups(
  groups: IDefaultPlaceholderKeyGroup[] = defaultPlaceholderKeyGroups
) {
  return groups.flatMap(group =>
    group.items.map(item => ({
      value: item.value,
      label: item.description
        ? `${item.value}（${item.description}）`
        : item.value,
      group: group.category
    }))
  )
}
