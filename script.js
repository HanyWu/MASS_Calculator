// 简单的平滑滚动导航
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (e) => {
    const targetId = link.getAttribute("href");
    if (!targetId || targetId === "#") return;
    const el = document.querySelector(targetId);
    if (!el) return;

    e.preventDefault();
    window.scrollTo({
      top: el.offsetTop - 72,
      behavior: "smooth",
    });
  });
});

// 元素单同位素质量 / 平均原子量 / 标称质量（常见元素，可按需要扩展）
const ELEMENT_MASS = {
  H: { mono: 1.00782503223, avg: 1.00794, nominal: 1 },
  C: { mono: 12.0, avg: 12.0107, nominal: 12 },
  N: { mono: 14.00307400443, avg: 14.0067, nominal: 14 },
  O: { mono: 15.99491461957, avg: 15.9994, nominal: 16 },
  S: { mono: 31.9720711744, avg: 32.065, nominal: 32 },
  P: { mono: 30.97376199842, avg: 30.973761, nominal: 31 },
  F: { mono: 18.99840316273, avg: 18.998403, nominal: 19 },
  Cl: { mono: 34.968852682, avg: 35.453, nominal: 35 },
  Br: { mono: 78.9183376, avg: 79.904, nominal: 79 },
  I: { mono: 126.9044719, avg: 126.90447, nominal: 127 },
  Na: { mono: 22.989769282, avg: 22.98977, nominal: 23 },
  K: { mono: 38.9637064864, avg: 39.0983, nominal: 39 },
  Ca: { mono: 39.962590863, avg: 40.078, nominal: 40 },
  Fe: { mono: 55.93493633, avg: 55.845, nominal: 56 },
};

const PROTON_MASS = 1.00727646688; // 质子质量
const ELECTRON_MASS = 0.000548579909065; // 电子质量

function parseFormula(formula) {
  if (!formula) {
    throw new Error("请输入化学式。");
  }
  const text = formula.replace(/\s+/g, "");
  const stack = [new Map()];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (ch === "(") {
      stack.push(new Map());
      i += 1;
    } else if (ch === ")") {
      i += 1;
      let numStr = "";
      while (i < text.length && /[0-9]/.test(text[i])) {
        numStr += text[i];
        i += 1;
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const group = stack.pop();
      if (!group) throw new Error("括号不匹配。");
      const current = stack[stack.length - 1];
      for (const [el, count] of group.entries()) {
        current.set(el, (current.get(el) || 0) + count * mult);
      }
    } else if (/[A-Z]/.test(ch)) {
      // 元素符号
      let symbol = ch;
      i += 1;
      if (i < text.length && /[a-z]/.test(text[i])) {
        symbol += text[i];
        i += 1;
      }
      let numStr = "";
      while (i < text.length && /[0-9]/.test(text[i])) {
        numStr += text[i];
        i += 1;
      }
      const count = numStr ? parseInt(numStr, 10) : 1;
      const current = stack[stack.length - 1];
      current.set(symbol, (current.get(symbol) || 0) + count);
    } else {
      throw new Error(`无法识别的字符：${ch}`);
    }
  }

  if (stack.length !== 1) {
    throw new Error("括号不匹配。");
  }

  const result = {};
  for (const [el, count] of stack[0].entries()) {
    result[el] = count;
  }
  return result;
}

function calcNeutralMasses(counts) {
  let mono = 0;
  let avg = 0;
  let nominal = 0;

  for (const el of Object.keys(counts)) {
    const data = ELEMENT_MASS[el];
    if (!data) {
      throw new Error(`不支持的元素：${el}。请在前端字典中补充该元素的质量数据。`);
    }
    const n = counts[el];
    mono += data.mono * n;
    avg += data.avg * n;
    nominal += data.nominal * n;
  }

  return { mono, avg, nominal };
}

function calcCharged(mono, avg, nominal, charge, useHCarrier) {
  if (!Number.isFinite(charge) || charge === 0) {
    throw new Error("电荷数 z 不能为空或为 0。");
  }
  let chargedMono;
  let chargedAvg;

  if (charge > 0) {
    if (useHCarrier) {
      chargedMono = mono + charge * PROTON_MASS;
      chargedAvg = avg + charge * PROTON_MASS;
    } else {
      chargedMono = mono - charge * ELECTRON_MASS;
      chargedAvg = avg - charge * ELECTRON_MASS;
    }
  } else {
    const zAbs = Math.abs(charge);
    if (useHCarrier) {
      chargedMono = mono - zAbs * PROTON_MASS;
      chargedAvg = avg - zAbs * PROTON_MASS;
    } else {
      chargedMono = mono + zAbs * ELECTRON_MASS;
      chargedAvg = avg + zAbs * ELECTRON_MASS;
    }
  }

  const mz = chargedMono / Math.abs(charge);
  return {
    chargedMono,
    chargedAvg,
    mz,
    nominal,
  };
}

function formatNumber(x, digits = 6) {
  if (!Number.isFinite(x)) return "—";
  return x.toFixed(digits);
}

function computeForFormula(formula, charge, useHCarrier) {
  const composition = parseFormula(formula);
  const neutral = calcNeutralMasses(composition);
  const charged = calcCharged(neutral.mono, neutral.avg, neutral.nominal, charge, useHCarrier);
  return {
    chargedMonoisotopicMass: charged.chargedMono,
    monoisotopicMz: charged.mz,
    chargedAverageMass: charged.chargedAvg,
    nominalMass: charged.nominal,
  };
}

// 单个化学式计算
const formulaInput = document.getElementById("formula-input");
const chargeInput = document.getElementById("charge-input");
const hCarrierInput = document.getElementById("h-carrier");
const singleCalcBtn = document.getElementById("single-calc-btn");
const singleError = document.getElementById("single-error");

const resMono = document.getElementById("res-monocharged");
const resMz = document.getElementById("res-mz");
const resAvg = document.getElementById("res-avgcharged");
const resNominal = document.getElementById("res-nominal");

if (singleCalcBtn) {
  singleCalcBtn.addEventListener("click", () => {
    singleError.textContent = "";
    const formula = formulaInput.value.trim();
    const charge = Number.parseInt(chargeInput.value, 10);
    const useHCarrier = hCarrierInput.checked;

    try {
      if (!formula) {
        throw new Error("请输入化学式。");
      }
      if (!Number.isFinite(charge) || charge === 0) {
        throw new Error("电荷数 z 不能为空或为 0。");
      }
      const result = computeForFormula(formula, charge, useHCarrier);
      resMono.textContent = formatNumber(result.chargedMonoisotopicMass, 6);
      resMz.textContent = formatNumber(result.monoisotopicMz, 6);
      resAvg.textContent = formatNumber(result.chargedAverageMass, 6);
      resNominal.textContent = formatNumber(result.nominalMass, 0);
    } catch (err) {
      singleError.textContent = err.message || String(err);
      resMono.textContent = "—";
      resMz.textContent = "—";
      resAvg.textContent = "—";
      resNominal.textContent = "—";
    }
  });
}

// 批量计算：CSV / XLSX
const batchFileInput = document.getElementById("batch-file");
const batchChargeInput = document.getElementById("batch-charge");
const batchHCarrierInput = document.getElementById("batch-h-carrier");
const batchRunBtn = document.getElementById("batch-run");
const batchStatus = document.getElementById("batch-status");

function escapeCsv(value) {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function handleCsvFile(file, charge, useHCarrier) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = reader.result;
      const lines = String(text)
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0);
      if (lines.length === 0) {
        throw new Error("CSV 文件为空。");
      }
      const header = lines[0].split(",");
      const formulaIndex = header.indexOf("formula");
      if (formulaIndex === -1) {
        throw new Error("CSV 首行未找到列名为 'formula' 的列。");
      }

      const extraHeaders = [
        "charged_monoisotopic_mass",
        "monoisotopic_mz",
        "charged_average_mass",
        "nominal_mass",
      ];
      const outLines = [];
      outLines.push(header.concat(extraHeaders).join(","));

      for (let i = 1; i < lines.length; i += 1) {
        const parts = lines[i].split(",");
        const formula = (parts[formulaIndex] || "").trim();
        if (!formula) {
          outLines.push(lines[i]);
          continue;
        }
        const result = computeForFormula(formula, charge, useHCarrier);
        const extraValues = [
          result.chargedMonoisotopicMass,
          result.monoisotopicMz,
          result.chargedAverageMass,
          result.nominalMass,
        ];

        const escaped = parts.map(escapeCsv).concat(extraValues.map(escapeCsv));
        outLines.push(escaped.join(","));
      }

      const outText = outLines.join("\n");
      const blob = new Blob([outText], { type: "text/csv;charset=utf-8" });
      const base = file.name.replace(/\.[^.]+$/, "");
      downloadBlob(blob, `${base}_calculated.csv`);
      batchStatus.textContent = "批量计算完成，CSV 文件已生成并开始下载。";
    } catch (err) {
      batchStatus.textContent = err.message || String(err);
    }
  };
  reader.onerror = () => {
    batchStatus.textContent = "读取 CSV 文件失败。";
  };
  reader.readAsText(file);
}

function handleXlsxFile(file, charge, useHCarrier) {
  if (typeof XLSX === "undefined") {
    batchStatus.textContent = "未加载 XLSX 库，无法解析 Excel 文件。";
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      if (!rows.length) {
        throw new Error("Excel 表为空。");
      }

      if (!Object.prototype.hasOwnProperty.call(rows[0], "formula")) {
        throw new Error("Excel 表中未找到列名为 'formula' 的列。");
      }

      const outRows = rows.map((row) => {
        const formulaRaw = row.formula;
        const formula = formulaRaw == null ? "" : String(formulaRaw).trim();
        if (!formula) return row;
        const result = computeForFormula(formula, charge, useHCarrier);
        return {
          ...row,
          charged_monoisotopic_mass: result.chargedMonoisotopicMass,
          monoisotopic_mz: result.monoisotopicMz,
          charged_average_mass: result.chargedAverageMass,
          nominal_mass: result.nominalMass,
        };
      });

      const newSheet = XLSX.utils.json_to_sheet(outRows);
      const newWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(newWb, newSheet, "calculated");
      const outData = XLSX.write(newWb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([outData], {
        type:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const base = file.name.replace(/\.[^.]+$/, "");
      downloadBlob(blob, `${base}_calculated.xlsx`);
      batchStatus.textContent = "批量计算完成，Excel 文件已生成并开始下载。";
    } catch (err) {
      batchStatus.textContent = err.message || String(err);
    }
  };
  reader.onerror = () => {
    batchStatus.textContent = "读取 Excel 文件失败。";
  };
  reader.readAsArrayBuffer(file);
}

if (batchRunBtn) {
  batchRunBtn.addEventListener("click", () => {
    batchStatus.textContent = "";
    const file = batchFileInput.files && batchFileInput.files[0];
    if (!file) {
      batchStatus.textContent = "请先选择一个 CSV 或 Excel 文件。";
      return;
    }
    const charge = Number.parseInt(batchChargeInput.value, 10);
    const useHCarrier = batchHCarrierInput.checked;

    if (!Number.isFinite(charge) || charge === 0) {
      batchStatus.textContent = "电荷数 z 不能为空或为 0。";
      return;
    }

    batchStatus.textContent = "正在计算，请稍候……";

    const lower = file.name.toLowerCase();
    if (lower.endsWith(".csv")) {
      handleCsvFile(file, charge, useHCarrier);
    } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      handleXlsxFile(file, charge, useHCarrier);
    } else {
      batchStatus.textContent = "暂不支持该文件类型，仅支持 CSV / XLSX / XLS。";
    }
  });
}
