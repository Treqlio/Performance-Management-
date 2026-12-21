import { ArticlePage } from "@/components/marketing/article-page";
import { ProductStory } from "@/components/marketing/product-story";
import { productContent } from "@/content/product";

function ProductPage() {
  return (
    <ArticlePage content={productContent} location="product">
      <ProductStory title="What Treqlio looks like so far." />
    </ArticlePage>
  );
}

export default ProductPage;
