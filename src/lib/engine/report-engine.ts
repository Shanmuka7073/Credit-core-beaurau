
import { ExtractedReport } from '../types/report';
import { CibilParser } from './parsers/cibil-parser';
import { CrifParser } from './parsers/crif-parser';

export class ReportEngine {
  /**
   * Identifies the bureau type based on text signatures.
   */
  public static detectBureau(text: string): 'CIBIL' | 'CRIF' {
    const normalized = text.toUpperCase();
    
    // CRIF Signatures
    if (
      normalized.includes('CRIF') || 
      normalized.includes('HIGH MARK') || 
      normalized.includes('PERFORM CONSUMER')
    ) {
      return 'CRIF';
    }

    // CIBIL Signatures (TransUnion)
    if (
      normalized.includes('CIBIL') || 
      normalized.includes('TRANSUNION') || 
      normalized.includes('CREDITVISION')
    ) {
      return 'CIBIL';
    }

    // Default to CIBIL if ambiguous, or could throw error
    return 'CIBIL';
  }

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
      throw new Error('Unsupported bureau type.');
    }
  }
}
