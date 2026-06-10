
import { ExtractedReport } from '../types/report';
import { CibilParser } from './parsers/cibil-parser';
import { CrifParser } from './parsers/crif-parser';

export class ReportEngine {
  public static async processText(
    text: string, 
    source: ExtractedReport['source'], 
    bureauType: 'CIBIL' | 'CRIF'
  ): Promise<ExtractedReport> {
    if (bureauType === 'CIBIL') {
      return CibilParser.parse(text, source);
    } else if (bureauType === 'CRIF') {
      return CrifParser.parse(text, source);
    } else {
      throw new Error('Unsupported bureau type selected.');
    }
  }
}
