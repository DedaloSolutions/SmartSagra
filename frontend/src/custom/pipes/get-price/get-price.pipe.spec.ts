import { LanguageService } from 'src/providers';
import { GetPricePipe } from './get-price.pipe';

describe('GetPricePipe', () => {
  it('create an instance', () => {
    const pipe = new GetPricePipe({} as LanguageService);
    expect(pipe).toBeTruthy();
  });
});
