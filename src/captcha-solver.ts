const CJY_API = "https://upload.chaojiying.net/Upload/Processing.php";
const CJY_CODETYPE = "4004";

interface ChaojiyingResult {
  err_no: number;
  err_str: string;
  pic_id: string;
  pic_str: string;
  md5: string;
}

export async function solveCaptcha(
  imageBase64: string,
  user: string,
  pass: string,
  softid: string
): Promise<string> {
  const body = new URLSearchParams({
    user,
    pass,
    softid,
    codetype: CJY_CODETYPE,
    file_base64: imageBase64,
  });

  const res = await fetch(CJY_API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data: ChaojiyingResult = await res.json();

  if (data.err_no !== 0) {
    throw new Error(`超级鹰识别失败: ${data.err_str} (code: ${data.err_no})`);
  }

  return data.pic_str;
}
